import fs from 'fs';
import path from 'path';
import {
  BusinessAccount,
  BulkPaymentBatch,
  ApprovalRequest,
  BusinessNotification,
  SavedPayee,
} from '@/types/business';
import type { WalletUser } from '@/types/wallet';
import type { AffiliateProfile, AffiliateReferral, AffiliateCommission, BusinessAffiliateProfile, BusinessReferral, BusinessCommission } from '@/types/affiliate';
import type { WhitelistedPayee } from '@/types/compliance';
import type { CreatorProspect, SuppressionEntry, OutreachPlatform } from '@/types/outreach';

const DATA_DIR = path.join(process.cwd(), 'data');

function readFile<T>(file: string, fallback: T): T {
  try {
    const p = path.join(DATA_DIR, file);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {}
  return fallback;
}

function writeFile<T>(file: string, data: T): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

async function readCol<T>(key: string): Promise<T[]> {
  return readFile<T[]>(`${key}.json`, []);
}

async function writeCol<T>(key: string, data: T[]): Promise<void> {
  writeFile(`${key}.json`, data);
}

// ─── Wallet Users ─────────────────────────────────────────────────────────────

export async function getWalletUsers(): Promise<WalletUser[]> {
  return readCol<WalletUser>('wallet-users');
}

export async function getWalletUserById(id: string): Promise<WalletUser | undefined> {
  return (await getWalletUsers()).find((u) => u.id === id);
}

export async function getWalletUserByEmail(email: string): Promise<WalletUser | undefined> {
  return (await getWalletUsers()).find((u) => u.email === email.toLowerCase());
}

export async function saveWalletUser(user: WalletUser): Promise<void> {
  const users = await getWalletUsers();
  const idx = users.findIndex((u) => u.id === user.id);
  if (idx >= 0) users[idx] = user; else users.push(user);
  await writeCol('wallet-users', users);
}

// ─── Business Accounts ────────────────────────────────────────────────────────

export async function getBusinessAccounts(): Promise<BusinessAccount[]> {
  return readCol<BusinessAccount>('business-accounts');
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
  if (idx >= 0) accounts[idx] = account; else accounts.push(account);
  await writeCol('business-accounts', accounts);
}

// ─── Payment Batches ──────────────────────────────────────────────────────────

export async function getPaymentBatches(): Promise<BulkPaymentBatch[]> {
  return readCol<BulkPaymentBatch>('payment-batches');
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
  if (idx >= 0) batches[idx] = batch; else batches.push(batch);
  await writeCol('payment-batches', batches);
}

// ─── Approvals ────────────────────────────────────────────────────────────────

export async function getApprovals(): Promise<ApprovalRequest[]> {
  return readCol<ApprovalRequest>('approval-requests');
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
  if (idx >= 0) approvals[idx] = approval; else approvals.push(approval);
  await writeCol('approval-requests', approvals);
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function getNotifications(): Promise<BusinessNotification[]> {
  return readCol<BusinessNotification>('business-notifications');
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
  await writeCol('business-notifications', all);
}

export async function markNotificationsRead(walletUserId: string, ids: string[]): Promise<void> {
  const all = await getNotifications();
  all.forEach((n) => {
    if (n.walletUserId === walletUserId && ids.includes(n.id)) n.read = true;
  });
  await writeCol('business-notifications', all);
}

// ─── Saved Payees ─────────────────────────────────────────────────────────────

export async function getSavedPayees(businessAccountId: string): Promise<SavedPayee[]> {
  return (await readCol<SavedPayee>('saved-payees'))
    .filter((p) => p.businessAccountId === businessAccountId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getSavedPayeeById(id: string): Promise<SavedPayee | undefined> {
  return (await readCol<SavedPayee>('saved-payees')).find((p) => p.id === id);
}

export async function savePayee(payee: SavedPayee): Promise<void> {
  const all = await readCol<SavedPayee>('saved-payees');
  const idx = all.findIndex((p) => p.id === payee.id);
  if (idx >= 0) all[idx] = payee; else all.push(payee);
  await writeCol('saved-payees', all);
}

export async function deletePayee(id: string): Promise<void> {
  const all = await readCol<SavedPayee>('saved-payees');
  await writeCol('saved-payees', all.filter((p) => p.id !== id));
}

// ─── Whitelist ────────────────────────────────────────────────────────────────

export async function getWhitelistedPayees(businessId: string): Promise<WhitelistedPayee[]> {
  return (await readCol<WhitelistedPayee>('whitelisted-payees')).filter((p) => p.businessId === businessId);
}

export async function saveWhitelistedPayee(payee: WhitelistedPayee): Promise<void> {
  const all = await readCol<WhitelistedPayee>('whitelisted-payees');
  const idx = all.findIndex((p) => p.id === payee.id);
  if (idx >= 0) all[idx] = payee; else all.push(payee);
  await writeCol('whitelisted-payees', all);
}

export async function deleteWhitelistedPayee(id: string, businessId: string): Promise<boolean> {
  const all = await readCol<WhitelistedPayee>('whitelisted-payees');
  const idx = all.findIndex((p) => p.id === id && p.businessId === businessId);
  if (idx < 0) return false;
  all.splice(idx, 1);
  await writeCol('whitelisted-payees', all);
  return true;
}

// ─── Affiliate Profiles ───────────────────────────────────────────────────────

export async function getAllAffiliateProfiles(): Promise<AffiliateProfile[]> {
  return readCol<AffiliateProfile>('affiliate-profiles');
}

export async function getAffiliateProfile(walletUserId: string): Promise<AffiliateProfile | undefined> {
  return (await readCol<AffiliateProfile>('affiliate-profiles')).find((p) => p.walletUserId === walletUserId);
}

export async function getAffiliateProfileByCode(code: string): Promise<AffiliateProfile | undefined> {
  return (await readCol<AffiliateProfile>('affiliate-profiles')).find((p) => p.affiliateCode === code);
}

export async function saveAffiliateProfile(profile: AffiliateProfile): Promise<void> {
  const all = await readCol<AffiliateProfile>('affiliate-profiles');
  const idx = all.findIndex((p) => p.walletUserId === profile.walletUserId);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  await writeCol('affiliate-profiles', all);
}

// ─── Affiliate Referrals ──────────────────────────────────────────────────────

export async function getAffiliateReferrals(affiliateWalletUserId: string): Promise<AffiliateReferral[]> {
  return (await readCol<AffiliateReferral>('affiliate-referrals'))
    .filter((r) => r.affiliateWalletUserId === affiliateWalletUserId)
    .sort((a, b) => new Date(b.referredAt).getTime() - new Date(a.referredAt).getTime());
}

export async function getReferralByReferredUser(referredWalletUserId: string): Promise<AffiliateReferral | undefined> {
  return (await readCol<AffiliateReferral>('affiliate-referrals')).find((r) => r.referredWalletUserId === referredWalletUserId);
}

export async function saveAffiliateReferral(referral: AffiliateReferral): Promise<void> {
  const all = await readCol<AffiliateReferral>('affiliate-referrals');
  const idx = all.findIndex((r) => r.id === referral.id);
  if (idx >= 0) all[idx] = referral; else all.push(referral);
  await writeCol('affiliate-referrals', all);
}

// ─── Affiliate Commissions ────────────────────────────────────────────────────

export async function getAffiliateCommissions(affiliateWalletUserId: string): Promise<AffiliateCommission[]> {
  return (await readCol<AffiliateCommission>('affiliate-commissions'))
    .filter((c) => c.affiliateWalletUserId === affiliateWalletUserId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveAffiliateCommission(commission: AffiliateCommission): Promise<void> {
  const all = await readCol<AffiliateCommission>('affiliate-commissions');
  const idx = all.findIndex((c) => c.id === commission.id);
  if (idx >= 0) all[idx] = commission; else all.push(commission);
  await writeCol('affiliate-commissions', all);
}

// ─── Business Affiliate Profiles ─────────────────────────────────────────────

export async function getBusinessAffiliateProfile(businessId: string): Promise<BusinessAffiliateProfile | undefined> {
  return (await readCol<BusinessAffiliateProfile>('biz-affiliate-profiles')).find((p) => p.businessId === businessId);
}

export async function getBusinessAffiliateProfileByCode(code: string): Promise<BusinessAffiliateProfile | undefined> {
  return (await readCol<BusinessAffiliateProfile>('biz-affiliate-profiles')).find((p) => p.affiliateCode === code);
}

export async function saveBusinessAffiliateProfile(profile: BusinessAffiliateProfile): Promise<void> {
  const all = await readCol<BusinessAffiliateProfile>('biz-affiliate-profiles');
  const idx = all.findIndex((p) => p.businessId === profile.businessId);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  await writeCol('biz-affiliate-profiles', all);
}

// ─── Business Referrals ───────────────────────────────────────────────────────

export async function getBusinessReferrals(affiliateBusinessId: string): Promise<BusinessReferral[]> {
  return (await readCol<BusinessReferral>('biz-referrals'))
    .filter((r) => r.affiliateBusinessId === affiliateBusinessId)
    .sort((a, b) => new Date(b.referredAt).getTime() - new Date(a.referredAt).getTime());
}

export async function getBusinessReferralByReferredBusiness(referredBusinessId: string): Promise<BusinessReferral | undefined> {
  return (await readCol<BusinessReferral>('biz-referrals')).find((r) => r.referredBusinessId === referredBusinessId);
}

export async function saveBusinessReferral(referral: BusinessReferral): Promise<void> {
  const all = await readCol<BusinessReferral>('biz-referrals');
  const idx = all.findIndex((r) => r.id === referral.id);
  if (idx >= 0) all[idx] = referral; else all.push(referral);
  await writeCol('biz-referrals', all);
}

// ─── Business Commissions ─────────────────────────────────────────────────────

export async function getBusinessCommissions(affiliateBusinessId: string): Promise<BusinessCommission[]> {
  return (await readCol<BusinessCommission>('biz-commissions'))
    .filter((c) => c.affiliateBusinessId === affiliateBusinessId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveBusinessCommission(commission: BusinessCommission): Promise<void> {
  const all = await readCol<BusinessCommission>('biz-commissions');
  const idx = all.findIndex((c) => c.id === commission.id);
  if (idx >= 0) all[idx] = commission; else all.push(commission);
  await writeCol('biz-commissions', all);
}

// ─── Pending Business Referrals ───────────────────────────────────────────────
// Stores a BIZ- code against a personal wallet user ID at signup.
// Consumed when they later create a business account.

interface PendingBizReferral {
  walletUserId: string;
  bizAffiliateCode: string;
  capturedAt: string;
}

export async function savePendingBizReferral(record: PendingBizReferral): Promise<void> {
  const all = await readCol<PendingBizReferral>('pending-biz-referrals');
  const idx = all.findIndex((r) => r.walletUserId === record.walletUserId);
  if (idx >= 0) all[idx] = record; else all.push(record);
  await writeCol('pending-biz-referrals', all);
}

export async function getPendingBizReferralByWallet(walletUserId: string): Promise<PendingBizReferral | undefined> {
  return (await readCol<PendingBizReferral>('pending-biz-referrals')).find((r) => r.walletUserId === walletUserId);
}

// ─── Creator Outreach: Prospects ──────────────────────────────────────────────

export async function getOutreachProspects(): Promise<CreatorProspect[]> {
  return readCol<CreatorProspect>('outreach-prospects');
}

export async function getOutreachProspectById(id: string): Promise<CreatorProspect | undefined> {
  return (await getOutreachProspects()).find((p) => p.id === id);
}

export async function getOutreachProspectByHandle(
  platform: OutreachPlatform,
  handle: string,
): Promise<CreatorProspect | undefined> {
  const h = handle.replace(/^@/, '').toLowerCase();
  return (await getOutreachProspects()).find((p) => p.platform === platform && p.handle === h);
}

export async function saveOutreachProspect(prospect: CreatorProspect): Promise<void> {
  const all = await getOutreachProspects();
  const idx = all.findIndex((p) => p.id === prospect.id);
  if (idx >= 0) all[idx] = prospect; else all.push(prospect);
  await writeCol('outreach-prospects', all);
}

// ─── Creator Outreach: Suppression list ───────────────────────────────────────

export async function getSuppressionEntries(): Promise<SuppressionEntry[]> {
  return readCol<SuppressionEntry>('outreach-suppression');
}

export async function getSuppressionByValue(value: string): Promise<SuppressionEntry | undefined> {
  const v = value.replace(/^@/, '').toLowerCase();
  return (await getSuppressionEntries()).find((e) => e.value === v);
}

export async function saveSuppressionEntry(entry: SuppressionEntry): Promise<void> {
  const all = await getSuppressionEntries();
  const idx = all.findIndex((e) => e.value === entry.value);
  if (idx >= 0) all[idx] = entry; else all.push(entry);
  await writeCol('outreach-suppression', all);
}
