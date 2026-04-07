/**
 * Affiliate storage router — same pattern as business-db.ts.
 *
 * • Locally (no UPSTASH_REDIS_REST_URL set) → file-based JSON in /data/
 * • On Vercel (UPSTASH_REDIS_REST_URL set)  → Upstash Redis via redis-adapter
 */

import * as fileAdapter from './db/file-adapter';
import type { AffiliateProfile, AffiliateReferral, AffiliateCommission } from '@/types/affiliate';

async function adapter() {
  if (process.env.UPSTASH_REDIS_REST_URL) {
    return import('./db/redis-adapter');
  }
  return fileAdapter;
}

// ─── Profiles ─────────────────────────────────────────────────────────────────

export async function getAffiliateProfile(walletUserId: string): Promise<AffiliateProfile | undefined> {
  return (await adapter()).getAffiliateProfile(walletUserId);
}

export async function getAffiliateProfileByCode(code: string): Promise<AffiliateProfile | undefined> {
  return (await adapter()).getAffiliateProfileByCode(code);
}

export async function saveAffiliateProfile(profile: AffiliateProfile): Promise<void> {
  return (await adapter()).saveAffiliateProfile(profile);
}

// ─── Referrals ────────────────────────────────────────────────────────────────

export async function getAffiliateReferrals(affiliateWalletUserId: string): Promise<AffiliateReferral[]> {
  return (await adapter()).getAffiliateReferrals(affiliateWalletUserId);
}

export async function getReferralByReferredUser(referredWalletUserId: string): Promise<AffiliateReferral | undefined> {
  return (await adapter()).getReferralByReferredUser(referredWalletUserId);
}

export async function saveAffiliateReferral(referral: AffiliateReferral): Promise<void> {
  return (await adapter()).saveAffiliateReferral(referral);
}

// ─── Commissions ──────────────────────────────────────────────────────────────

export async function getAffiliateCommissions(affiliateWalletUserId: string): Promise<AffiliateCommission[]> {
  return (await adapter()).getAffiliateCommissions(affiliateWalletUserId);
}

export async function saveAffiliateCommission(commission: AffiliateCommission): Promise<void> {
  return (await adapter()).saveAffiliateCommission(commission);
}
