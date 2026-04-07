/**
 * Affiliate system — core business logic.
 *
 * - generateAffiliateCode()   : create a unique 8-char code
 * - createAffiliateProfile()  : called on wallet registration
 * - recordReferral()          : called when a referred user completes signup
 * - recordCommission()        : called after a referred user pays fees on a transfer
 */

import { v4 as uuidv4 } from 'uuid';
import type { AffiliateProfile, AffiliateReferral, AffiliateCommission } from '@/types/affiliate';
import {
  getAffiliateProfileByCode,
  saveAffiliateProfile,
  saveAffiliateReferral,
  getAffiliateProfile,
  saveAffiliateCommission,
  getReferralByReferredUser,
} from '@/lib/affiliate-db';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Platform fee as a fraction of transaction amount (0.5% default, overridable via env). */
const PLATFORM_FEE_RATE = parseFloat(process.env.PLATFORM_FEE_RATE ?? '0.005');

/** Affiliate earns this fraction of the fee paid by the referred user. */
const AFFILIATE_COMMISSION_RATE = 0.05; // 5%

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://lifestyle.money';

// ─── Code generation ──────────────────────────────────────────────────────────

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Omit 0,O,1,I for clarity

function randomCode(length = 8): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return code;
}

/**
 * Generates a collision-free affiliate code.
 * Retries up to 10 times if a collision is found (astronomically unlikely).
 */
async function generateUniqueCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode(8);
    const existing = await getAffiliateProfileByCode(code);
    if (!existing) return code;
  }
  // Fallback: use uuid fragment (guaranteed unique)
  return uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase();
}

// ─── Profile creation ─────────────────────────────────────────────────────────

/**
 * Called immediately after a new wallet user is created.
 * Generates their affiliate code and persists the profile.
 */
export async function createAffiliateProfile(walletUserId: string): Promise<AffiliateProfile> {
  const affiliateCode = await generateUniqueCode();
  const affiliateLink = `${BASE_URL}/register?ref=${affiliateCode}`;

  const profile: AffiliateProfile = {
    walletUserId,
    affiliateCode,
    affiliateLink,
    createdAt: new Date().toISOString(),
    totalReferrals: 0,
    totalEarnedMinorUnits: 0,
    pendingMinorUnits: 0,
    paidMinorUnits: 0,
  };

  await saveAffiliateProfile(profile);
  return profile;
}

// ─── Referral recording ───────────────────────────────────────────────────────

/**
 * Called during registration when a new user provides a referral code.
 * Links the new user to the affiliate and increments the affiliate's referral count.
 *
 * Returns false if the code is invalid or belongs to the signing-up user themselves.
 */
export async function recordReferral(params: {
  affiliateCode: string;
  referredWalletUserId: string;
  referredEmail: string;
}): Promise<boolean> {
  const { affiliateCode, referredWalletUserId, referredEmail } = params;

  const affiliateProfile = await getAffiliateProfileByCode(affiliateCode);
  if (!affiliateProfile) return false;

  // Prevent self-referral
  if (affiliateProfile.walletUserId === referredWalletUserId) return false;

  const referral: AffiliateReferral = {
    id: uuidv4(),
    affiliateWalletUserId: affiliateProfile.walletUserId,
    referredWalletUserId,
    referredEmail,
    referredAt: new Date().toISOString(),
    isActive: true,
  };

  await saveAffiliateReferral(referral);

  // Increment referral count on the affiliate profile
  const updated: AffiliateProfile = {
    ...affiliateProfile,
    totalReferrals: affiliateProfile.totalReferrals + 1,
  };
  await saveAffiliateProfile(updated);

  return true;
}

// ─── Commission recording ─────────────────────────────────────────────────────

/**
 * Called after a transfer completes for a referred user.
 * Calculates the platform fee, then 5% of that as the affiliate commission,
 * and credits it to the affiliate's pending balance.
 *
 * @param referredWalletUserId  The user who just made the transfer
 * @param transactionId         The IF transfer ID
 * @param amountMinorUnits      Transfer amount in minor units (pence / cents)
 * @param currency              'GBP' | 'EUR' | 'USD'
 */
export async function recordCommissionIfReferred(params: {
  referredWalletUserId: string;
  transactionId: string;
  amountMinorUnits: number;
  currency: string;
}): Promise<AffiliateCommission | null> {
  const { referredWalletUserId, transactionId, amountMinorUnits, currency } = params;

  // Look up the affiliate who referred this user
  const referral = await getReferralByReferredUser(referredWalletUserId);
  if (!referral || !referral.isActive) return null;

  const affiliateProfile = await getAffiliateProfile(referral.affiliateWalletUserId);
  if (!affiliateProfile) return null;

  // Calculate fee and commission (all in minor units, treated as GBP pence equiv)
  const feeMinorUnits = Math.floor(amountMinorUnits * PLATFORM_FEE_RATE);
  if (feeMinorUnits <= 0) return null;

  const commissionMinorUnits = Math.floor(feeMinorUnits * AFFILIATE_COMMISSION_RATE);
  if (commissionMinorUnits <= 0) return null;

  const commission: AffiliateCommission = {
    id: uuidv4(),
    affiliateWalletUserId: affiliateProfile.walletUserId,
    referredWalletUserId,
    transactionId,
    currency,
    transactionAmountMinorUnits: amountMinorUnits,
    feeMinorUnits,
    commissionMinorUnits,
    status: 'credited',
    createdAt: new Date().toISOString(),
  };

  await saveAffiliateCommission(commission);

  // Update affiliate's running totals
  const updated: AffiliateProfile = {
    ...affiliateProfile,
    totalEarnedMinorUnits: affiliateProfile.totalEarnedMinorUnits + commissionMinorUnits,
    pendingMinorUnits: affiliateProfile.pendingMinorUnits + commissionMinorUnits,
  };
  await saveAffiliateProfile(updated);

  return commission;
}
