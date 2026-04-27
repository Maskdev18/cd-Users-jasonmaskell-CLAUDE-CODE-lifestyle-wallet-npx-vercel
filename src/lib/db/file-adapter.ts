/**
 * File-based storage adapter — used for local development only.
 * Reads/writes JSON files in /data/. Not suitable for Vercel (ephemeral FS).
 */
import fs from 'fs';
import path from 'path';
import {
  BusinessAccount,
  BulkPaymentBatch,
  ApprovalRequest,
  BusinessNotification,
  SavedPayee,
} from '@/types/business';
import type { AffiliateProfile, AffiliateReferral, AffiliateCommission, BusinessAffiliateProfile, BusinessReferral, BusinessCommission } from '@/types/affiliate';
import type { WhitelistedPayee } from '@/types/compliance';

// On Vercel (read-only CWD), write to /tmp instead
const DATA_DIR = process.env.VERCEL
  ? '/tmp/lm-data'
  : path.join(process.cwd(), 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function read<T>(file: string, fallback: T): T {
  try {
    const p = path.join(DATA_DIR, file);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return fallback;
}

function write<T>(file: string, data: T) {
  ensureDir();
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

// ─── Business Accounts ────────────────────────────────────────────────────────

export async function getBusinessAccounts(): Promise<BusinessAccount[]> {
  return read<BusinessAccount[]>('business-accounts.json', []);
}

export async function getBusinessAccountById(id: string): Promise<BusinessAccount | undefined> {
  return (await getBusinessAccounts()).find((a) => a.id === id);
}

export async function getBusinessAccountByEmail(email: string): Promise<BusinessAccount | undefined> {
  return (await getBusinessAccounts()).find((a) => a.email === email.toLowerCase());
}

export async function getBusinessAccountByWalletUser(walletUserId: string): Promise<BusinessAccount | undefined> {
  return (await getBusinessAccounts()).find((a) => a.walletUserId === walletUserId);
}

export async function saveBusinessAccount(account: BusinessAccount): Promise<void> {
  const accounts = await getBusinessAccounts();
  const idx = accounts.findIndex((a) => a.id === account.id);
  if (idx >= 0) accounts[idx] = account;
  else accounts.push(account);
  write('business-accounts.json', accounts);
}

// ─── Payment Batches ──────────────────────────────────────────────────────────

export async function getPaymentBatches(): Promise<BulkPaymentBatch[]> {
  return read<BulkPaymentBatch[]>('payment-batches.json', []);
}

export async function getPaymentBatchById(id: string): Promise<BulkPaymentBatch | undefined> {
  return (await getPaymentBatches()).find((b) => b.id === id);
}

export async function getPaymentBatchesByBusiness(businessAccountId: string): Promise<BulkPaymentBatch[]> {
  return (await getPaymentBatches())
    .filter((b) => b.businessAccountId === businessAccountId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function savePaymentBatch(batch: BulkPaymentBatch): Promise<void> {
  const batches = await getPaymentBatches();
  const idx = batches.findIndex((b) => b.id === batch.id);
  if (idx >= 0) batches[idx] = batch;
  else batches.push(batch);
  write('payment-batches.json', batches);
}

// ─── Approvals ────────────────────────────────────────────────────────────────

export async function getApprovals(): Promise<ApprovalRequest[]> {
  return read<ApprovalRequest[]>('approval-requests.json', []);
}

export async function getApprovalById(id: string): Promise<ApprovalRequest | undefined> {
  return (await getApprovals()).find((a) => a.id === id);
}

export async function getApprovalByBatchId(batchId: string): Promise<ApprovalRequest | undefined> {
  return (await getApprovals()).find((a) => a.batchId === batchId);
}

export async function getPendingApprovalsByWalletUser(walletUserId: string): Promise<ApprovalRequest[]> {
  const now = new Date().toISOString();
  return (await getApprovals())
    .filter((a) => {
      if (!['pending', 'partially_approved'].includes(a.status)) return false;
      if (a.expiresAt <= now) return false;
      const canApprove = a.walletUserId === walletUserId || a.additionalSignatories?.includes(walletUserId);
      if (!canApprove) return false;
      const alreadyApproved = a.approvals?.some((ap) => ap.walletUserId === walletUserId);
      return !alreadyApproved;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveApproval(approval: ApprovalRequest): Promise<void> {
  const approvals = await getApprovals();
  const idx = approvals.findIndex((a) => a.id === approval.id);
  if (idx >= 0) approvals[idx] = approval;
  else approvals.push(approval);
  write('approval-requests.json', approvals);
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function getNotifications(): Promise<BusinessNotification[]> {
  return read<BusinessNotification[]>('business-notifications.json', []);
}

export async function getNotificationsByWalletUser(walletUserId: string): Promise<BusinessNotification[]> {
  return (await getNotifications())
    .filter((n) => n.walletUserId === walletUserId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveNotification(notification: BusinessNotification): Promise<void> {
  const all = await getNotifications();
  const userNotifs = all.filter((n) => n.walletUserId === notification.walletUserId);
  if (userNotifs.length >= 200) {
    const oldest = userNotifs[userNotifs.length - 1];
    const idx = all.findIndex((n) => n.id === oldest.id);
    if (idx >= 0) all.splice(idx, 1);
  }
  all.push(notification);
  write('business-notifications.json', all);
}

export async function markNotificationsRead(walletUserId: string, ids: string[]): Promise<void> {
  const all = await getNotifications();
  all.forEach((n) => {
    if (n.walletUserId === walletUserId && ids.includes(n.id)) n.read = true;
  });
  write('business-notifications.json', all);
}

// ─── Saved Payees ─────────────────────────────────────────────────────────────

export async function getSavedPayees(businessAccountId: string): Promise<SavedPayee[]> {
  const all = read<SavedPayee[]>('saved-payees.json', []);
  return all
    .filter((p) => p.businessAccountId === businessAccountId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getSavedPayeeById(id: string): Promise<SavedPayee | undefined> {
  return read<SavedPayee[]>('saved-payees.json', []).find((p) => p.id === id);
}

export async function savePayee(payee: SavedPayee): Promise<void> {
  const all = read<SavedPayee[]>('saved-payees.json', []);
  const idx = all.findIndex((p) => p.id === payee.id);
  if (idx >= 0) all[idx] = payee;
  else all.push(payee);
  write('saved-payees.json', all);
}

export async function deletePayee(id: string): Promise<void> {
  const all = read<SavedPayee[]>('saved-payees.json', []);
  write('saved-payees.json', all.filter((p) => p.id !== id));
}

// ─── Whitelist ────────────────────────────────────────────────────────────────

export async function getWhitelistedPayees(businessId: string): Promise<WhitelistedPayee[]> {
  return read<WhitelistedPayee[]>('whitelisted-payees.json', []).filter((p) => p.businessId === businessId);
}

export async function saveWhitelistedPayee(payee: WhitelistedPayee): Promise<void> {
  const all = read<WhitelistedPayee[]>('whitelisted-payees.json', []);
  const idx = all.findIndex((p) => p.id === payee.id);
  if (idx >= 0) all[idx] = payee; else all.push(payee);
  write('whitelisted-payees.json', all);
}

export async function deleteWhitelistedPayee(id: string, businessId: string): Promise<boolean> {
  const all = read<WhitelistedPayee[]>('whitelisted-payees.json', []);
  const idx = all.findIndex((p) => p.id === id && p.businessId === businessId);
  if (idx < 0) return false;
  all.splice(idx, 1);
  write('whitelisted-payees.json', all);
  return true;
}

// ─── Affiliate Profiles ───────────────────────────────────────────────────────

export async function getAffiliateProfile(walletUserId: string): Promise<AffiliateProfile | undefined> {
  return read<AffiliateProfile[]>('affiliate-profiles.json', [])
    .find((p) => p.walletUserId === walletUserId);
}

export async function getAffiliateProfileByCode(code: string): Promise<AffiliateProfile | undefined> {
  return read<AffiliateProfile[]>('affiliate-profiles.json', [])
    .find((p) => p.affiliateCode === code);
}

export async function saveAffiliateProfile(profile: AffiliateProfile): Promise<void> {
  const all = read<AffiliateProfile[]>('affiliate-profiles.json', []);
  const idx = all.findIndex((p) => p.walletUserId === profile.walletUserId);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  write('affiliate-profiles.json', all);
}

// ─── Affiliate Referrals ──────────────────────────────────────────────────────

export async function getAffiliateReferrals(affiliateWalletUserId: string): Promise<AffiliateReferral[]> {
  return read<AffiliateReferral[]>('affiliate-referrals.json', [])
    .filter((r) => r.affiliateWalletUserId === affiliateWalletUserId)
    .sort((a, b) => new Date(b.referredAt).getTime() - new Date(a.referredAt).getTime());
}

export async function getReferralByReferredUser(referredWalletUserId: string): Promise<AffiliateReferral | undefined> {
  return read<AffiliateReferral[]>('affiliate-referrals.json', [])
    .find((r) => r.referredWalletUserId === referredWalletUserId);
}

export async function saveAffiliateReferral(referral: AffiliateReferral): Promise<void> {
  const all = read<AffiliateReferral[]>('affiliate-referrals.json', []);
  const idx = all.findIndex((r) => r.id === referral.id);
  if (idx >= 0) all[idx] = referral; else all.push(referral);
  write('affiliate-referrals.json', all);
}

// ─── Affiliate Commissions ────────────────────────────────────────────────────

export async function getAffiliateCommissions(affiliateWalletUserId: string): Promise<AffiliateCommission[]> {
  return read<AffiliateCommission[]>('affiliate-commissions.json', [])
    .filter((c) => c.affiliateWalletUserId === affiliateWalletUserId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveAffiliateCommission(commission: AffiliateCommission): Promise<void> {
  const all = read<AffiliateCommission[]>('affiliate-commissions.json', []);
  const idx = all.findIndex((c) => c.id === commission.id);
  if (idx >= 0) all[idx] = commission; else all.push(commission);
  write('affiliate-commissions.json', all);
}

// ─── Business Affiliate Profiles ─────────────────────────────────────────────

export async function getBusinessAffiliateProfile(businessId: string): Promise<BusinessAffiliateProfile | undefined> {
  return read<BusinessAffiliateProfile[]>('biz-affiliate-profiles.json', [])
    .find((p) => p.businessId === businessId);
}

export async function getBusinessAffiliateProfileByCode(code: string): Promise<BusinessAffiliateProfile | undefined> {
  return read<BusinessAffiliateProfile[]>('biz-affiliate-profiles.json', [])
    .find((p) => p.affiliateCode === code);
}

export async function saveBusinessAffiliateProfile(profile: BusinessAffiliateProfile): Promise<void> {
  const all = read<BusinessAffiliateProfile[]>('biz-affiliate-profiles.json', []);
  const idx = all.findIndex((p) => p.businessId === profile.businessId);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  write('biz-affiliate-profiles.json', all);
}

// ─── Business Referrals ───────────────────────────────────────────────────────

export async function getBusinessReferrals(affiliateBusinessId: string): Promise<BusinessReferral[]> {
  return read<BusinessReferral[]>('biz-referrals.json', [])
    .filter((r) => r.affiliateBusinessId === affiliateBusinessId)
    .sort((a, b) => new Date(b.referredAt).getTime() - new Date(a.referredAt).getTime());
}

export async function getBusinessReferralByReferredBusiness(referredBusinessId: string): Promise<BusinessReferral | undefined> {
  return read<BusinessReferral[]>('biz-referrals.json', [])
    .find((r) => r.referredBusinessId === referredBusinessId);
}

export async function saveBusinessReferral(referral: BusinessReferral): Promise<void> {
  const all = read<BusinessReferral[]>('biz-referrals.json', []);
  const idx = all.findIndex((r) => r.id === referral.id);
  if (idx >= 0) all[idx] = referral; else all.push(referral);
  write('biz-referrals.json', all);
}

// ─── Business Commissions ─────────────────────────────────────────────────────

export async function getBusinessCommissions(affiliateBusinessId: string): Promise<BusinessCommission[]> {
  return read<BusinessCommission[]>('biz-commissions.json', [])
    .filter((c) => c.affiliateBusinessId === affiliateBusinessId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveBusinessCommission(commission: BusinessCommission): Promise<void> {
  const all = read<BusinessCommission[]>('biz-commissions.json', []);
  const idx = all.findIndex((c) => c.id === commission.id);
  if (idx >= 0) all[idx] = commission; else all.push(commission);
  write('biz-commissions.json', all);
}
