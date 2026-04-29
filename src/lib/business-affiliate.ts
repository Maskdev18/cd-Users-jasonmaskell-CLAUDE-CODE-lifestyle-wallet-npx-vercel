import { v4 as uuidv4 } from 'uuid';
import type { BusinessAffiliateProfile, BusinessReferral, BusinessCommission } from '@/types/affiliate';
import {
  getBusinessAffiliateProfileByCode,
  saveBusinessAffiliateProfile,
  saveBusinessReferral,
  getBusinessAffiliateProfile,
  saveBusinessCommission,
  getBusinessReferralByReferredBusiness,
  getPendingBizReferralByWallet,
} from '@/lib/business-affiliate-db';

const PLATFORM_FEE_RATE  = parseFloat(process.env.PLATFORM_FEE_RATE ?? '0.005');
const COMMISSION_RATE    = 0.05; // 5% of fee
const BASE_URL           = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://lifestyle.money';

// Business referral codes are BIZ-XXXXXXXX — the prefix makes them
// unambiguous from personal codes in shared signup URLs.
export function isBusinessReferralCode(code: string): boolean {
  return code.startsWith('BIZ-');
}

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(length = 8): string {
  let code = '';
  for (let i = 0; i < length; i++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
  return code;
}

async function generateUniqueCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = `BIZ-${randomCode(8)}`;
    const existing = await getBusinessAffiliateProfileByCode(code);
    if (!existing) return code;
  }
  return `BIZ-${uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export async function createBusinessAffiliateProfile(
  businessId: string,
  businessName: string,
): Promise<BusinessAffiliateProfile> {
  const affiliateCode = await generateUniqueCode();
  const affiliateLink = `${BASE_URL}/?ref=${affiliateCode}`;

  const profile: BusinessAffiliateProfile = {
    businessId,
    businessName,
    affiliateCode,
    affiliateLink,
    createdAt: new Date().toISOString(),
    totalReferrals: 0,
    totalEarnedMinorUnits: 0,
    pendingMinorUnits: 0,
    paidMinorUnits: 0,
  };

  await saveBusinessAffiliateProfile(profile);
  return profile;
}

export async function recordBusinessReferral(params: {
  affiliateCode: string;
  referredBusinessId: string;
  referredBusinessName: string;
  referredEmail: string;
}): Promise<boolean> {
  const { affiliateCode, referredBusinessId, referredBusinessName, referredEmail } = params;

  const profile = await getBusinessAffiliateProfileByCode(affiliateCode);
  if (!profile) return false;
  if (profile.businessId === referredBusinessId) return false; // no self-referral

  const referral: BusinessReferral = {
    id: uuidv4(),
    affiliateBusinessId: profile.businessId,
    referredBusinessId,
    referredBusinessName,
    referredEmail,
    referredAt: new Date().toISOString(),
    isActive: true,
  };

  await saveBusinessReferral(referral);

  await saveBusinessAffiliateProfile({
    ...profile,
    totalReferrals: profile.totalReferrals + 1,
  });

  return true;
}

// Credits the referring business when a personal wallet user (who arrived via a
// BIZ- referral link) makes a transfer, before they have a business account.
export async function recordBusinessCommissionFromPersonalWallet(params: {
  walletUserId: string;
  transactionId: string;
  amountMinorUnits: number;
  currency: string;
}): Promise<BusinessCommission | null> {
  const { walletUserId, transactionId, amountMinorUnits, currency } = params;

  const pending = await getPendingBizReferralByWallet(walletUserId);
  if (!pending) return null;

  const profile = await getBusinessAffiliateProfileByCode(pending.bizAffiliateCode);
  if (!profile) return null;

  const feeMinorUnits = Math.floor(amountMinorUnits * PLATFORM_FEE_RATE);
  if (feeMinorUnits <= 0) return null;

  const commissionMinorUnits = Math.floor(feeMinorUnits * COMMISSION_RATE);
  if (commissionMinorUnits <= 0) return null;

  const commission: BusinessCommission = {
    id: uuidv4(),
    affiliateBusinessId: profile.businessId,
    referredBusinessId: `personal:${walletUserId}`,
    transactionId,
    currency,
    transactionAmountMinorUnits: amountMinorUnits,
    feeMinorUnits,
    commissionMinorUnits,
    status: 'credited',
    createdAt: new Date().toISOString(),
  };

  await saveBusinessCommission(commission);

  await saveBusinessAffiliateProfile({
    ...profile,
    totalEarnedMinorUnits: profile.totalEarnedMinorUnits + commissionMinorUnits,
    pendingMinorUnits: profile.pendingMinorUnits + commissionMinorUnits,
  });

  return commission;
}

export async function recordBusinessCommissionIfReferred(params: {
  referredBusinessId: string;
  transactionId: string;
  amountMinorUnits: number;
  currency: string;
}): Promise<BusinessCommission | null> {
  const { referredBusinessId, transactionId, amountMinorUnits, currency } = params;

  const referral = await getBusinessReferralByReferredBusiness(referredBusinessId);
  if (!referral || !referral.isActive) return null;

  const profile = await getBusinessAffiliateProfile(referral.affiliateBusinessId);
  if (!profile) return null;

  const feeMinorUnits = Math.floor(amountMinorUnits * PLATFORM_FEE_RATE);
  if (feeMinorUnits <= 0) return null;

  const commissionMinorUnits = Math.floor(feeMinorUnits * COMMISSION_RATE);
  if (commissionMinorUnits <= 0) return null;

  const commission: BusinessCommission = {
    id: uuidv4(),
    affiliateBusinessId: profile.businessId,
    referredBusinessId,
    transactionId,
    currency,
    transactionAmountMinorUnits: amountMinorUnits,
    feeMinorUnits,
    commissionMinorUnits,
    status: 'credited',
    createdAt: new Date().toISOString(),
  };

  await saveBusinessCommission(commission);

  await saveBusinessAffiliateProfile({
    ...profile,
    totalEarnedMinorUnits: profile.totalEarnedMinorUnits + commissionMinorUnits,
    pendingMinorUnits: profile.pendingMinorUnits + commissionMinorUnits,
  });

  return commission;
}
