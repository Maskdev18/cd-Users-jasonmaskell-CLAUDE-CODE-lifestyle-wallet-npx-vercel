/**
 * Vercel KV (Upstash Redis) storage adapter — used in production on Vercel.
 *
 * Key scheme:
 *   lm:biz:account:{id}                 → BusinessAccount JSON
 *   lm:biz:account:email:{email}        → account id (index)
 *   lm:biz:account:wallet:{walletId}    → account id (index)
 *   lm:biz:batch:{id}                   → BulkPaymentBatch JSON
 *   lm:biz:batches:{businessId}         → sorted set of batch ids (score = createdAt timestamp)
 *   lm:biz:approval:{id}               → ApprovalRequest JSON
 *   lm:biz:approval:batch:{batchId}    → approval id
 *   lm:biz:approval:pending:{walletId} → set of pending approval ids
 *   lm:biz:notif:{id}                  → BusinessNotification JSON
 *   lm:biz:notifs:{walletId}           → list of notif ids (newest-first, capped at 200)
 */
import { Redis } from '@upstash/redis';

const kv = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});
import type { AffiliateProfile, AffiliateReferral, AffiliateCommission } from '@/types/affiliate';
import type { WhitelistedPayee } from '@/types/compliance';
import type { CreatorProspect, SuppressionEntry, OutreachPlatform } from '@/types/outreach';
import {
  BusinessAccount,
  BulkPaymentBatch,
  ApprovalRequest,
  BusinessNotification,
  SavedPayee,
} from '@/types/business';

// ─── Business Accounts ────────────────────────────────────────────────────────

export async function getBusinessAccounts(): Promise<BusinessAccount[]> {
  // For list-all we use a scan pattern — only needed for admin; kept simple
  const keys = await kv.keys('lm:biz:account:*');
  const accountKeys = keys.filter(
    (k) => !k.includes(':email:') && !k.includes(':wallet:'),
  );
  if (accountKeys.length === 0) return [];
  const accounts = await Promise.all(accountKeys.map((k) => kv.get<BusinessAccount>(k)));
  return accounts.filter(Boolean) as BusinessAccount[];
}

export async function getBusinessAccountById(id: string): Promise<BusinessAccount | undefined> {
  const account = await kv.get<BusinessAccount>(`lm:biz:account:${id}`);
  return account ?? undefined;
}

export async function getBusinessAccountByEmail(email: string): Promise<BusinessAccount | undefined> {
  const id = await kv.get<string>(`lm:biz:account:email:${email.toLowerCase()}`);
  if (!id) return undefined;
  return getBusinessAccountById(id);
}

export async function getBusinessAccountByWalletUser(walletUserId: string): Promise<BusinessAccount | undefined> {
  const id = await kv.get<string>(`lm:biz:account:wallet:${walletUserId}`);
  if (!id) return undefined;
  return getBusinessAccountById(id);
}

export async function saveBusinessAccount(account: BusinessAccount): Promise<void> {
  await Promise.all([
    kv.set(`lm:biz:account:${account.id}`, account),
    kv.set(`lm:biz:account:email:${account.email}`, account.id),
    kv.set(`lm:biz:account:wallet:${account.walletUserId}`, account.id),
  ]);
}

// ─── Payment Batches ──────────────────────────────────────────────────────────

export async function getPaymentBatches(): Promise<BulkPaymentBatch[]> {
  const keys = await kv.keys('lm:biz:batch:*');
  const batchKeys = keys.filter((k) => !k.includes(':batches:'));
  if (batchKeys.length === 0) return [];
  const batches = await Promise.all(batchKeys.map((k) => kv.get<BulkPaymentBatch>(k)));
  return batches.filter(Boolean) as BulkPaymentBatch[];
}

export async function getPaymentBatchById(id: string): Promise<BulkPaymentBatch | undefined> {
  const batch = await kv.get<BulkPaymentBatch>(`lm:biz:batch:${id}`);
  return batch ?? undefined;
}

export async function getPaymentBatchesByBusiness(businessAccountId: string): Promise<BulkPaymentBatch[]> {
  // Retrieve ids from sorted set (score = createdAt ms, highest = newest)
  const ids = await kv.zrange<string[]>(
    `lm:biz:batches:${businessAccountId}`,
    0,
    49,
    { rev: true },
  );
  if (!ids || ids.length === 0) return [];
  const batches = await Promise.all(ids.map((id) => kv.get<BulkPaymentBatch>(`lm:biz:batch:${id}`)));
  return batches.filter(Boolean) as BulkPaymentBatch[];
}

export async function savePaymentBatch(batch: BulkPaymentBatch): Promise<void> {
  const score = new Date(batch.createdAt).getTime();
  await Promise.all([
    kv.set(`lm:biz:batch:${batch.id}`, batch),
    kv.zadd(`lm:biz:batches:${batch.businessAccountId}`, { score, member: batch.id }),
  ]);
}

// ─── Approvals ────────────────────────────────────────────────────────────────

export async function getApprovals(): Promise<ApprovalRequest[]> {
  const keys = await kv.keys('lm:biz:approval:*');
  const approvalKeys = keys.filter(
    (k) => !k.includes(':batch:') && !k.includes(':pending:'),
  );
  if (approvalKeys.length === 0) return [];
  const approvals = await Promise.all(approvalKeys.map((k) => kv.get<ApprovalRequest>(k)));
  return approvals.filter(Boolean) as ApprovalRequest[];
}

export async function getApprovalById(id: string): Promise<ApprovalRequest | undefined> {
  const approval = await kv.get<ApprovalRequest>(`lm:biz:approval:${id}`);
  return approval ?? undefined;
}

export async function getApprovalByBatchId(batchId: string): Promise<ApprovalRequest | undefined> {
  const id = await kv.get<string>(`lm:biz:approval:batch:${batchId}`);
  if (!id) return undefined;
  return getApprovalById(id);
}

export async function getPendingApprovalsByWalletUser(walletUserId: string): Promise<ApprovalRequest[]> {
  const ids = await kv.smembers<string[]>(`lm:biz:approval:pending:${walletUserId}`);
  if (!ids || ids.length === 0) return [];

  const approvals = await Promise.all(ids.map((id) => kv.get<ApprovalRequest>(`lm:biz:approval:${id}`)));
  const now = new Date().toISOString();

  return (approvals.filter(Boolean) as ApprovalRequest[])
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
  const allSignatories = [approval.walletUserId, ...(approval.additionalSignatories || [])];
  const isPending = ['pending', 'partially_approved'].includes(approval.status);

  const ops: Promise<unknown>[] = [
    kv.set(`lm:biz:approval:${approval.id}`, approval),
    kv.set(`lm:biz:approval:batch:${approval.batchId}`, approval.id),
  ];

  for (const uid of allSignatories) {
    if (isPending) {
      ops.push(kv.sadd(`lm:biz:approval:pending:${uid}`, approval.id));
    } else {
      ops.push(kv.srem(`lm:biz:approval:pending:${uid}`, approval.id));
    }
  }

  await Promise.all(ops);
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function getNotifications(): Promise<BusinessNotification[]> {
  const keys = await kv.keys('lm:biz:notif:*');
  const notifKeys = keys.filter((k) => !k.includes(':notifs:'));
  if (notifKeys.length === 0) return [];
  const notifs = await Promise.all(notifKeys.map((k) => kv.get<BusinessNotification>(k)));
  return notifs.filter(Boolean) as BusinessNotification[];
}

export async function getNotificationsByWalletUser(walletUserId: string): Promise<BusinessNotification[]> {
  // List is newest-first (LPUSH), capped at 200
  const ids = await kv.lrange<string>(`lm:biz:notifs:${walletUserId}`, 0, 49);
  if (!ids || ids.length === 0) return [];
  const notifs = await Promise.all(ids.map((id) => kv.get<BusinessNotification>(`lm:biz:notif:${id}`)));
  return notifs.filter(Boolean) as BusinessNotification[];
}

export async function saveNotification(notification: BusinessNotification): Promise<void> {
  const listKey = `lm:biz:notifs:${notification.walletUserId}`;
  await Promise.all([
    kv.set(`lm:biz:notif:${notification.id}`, notification),
    kv.lpush(listKey, notification.id),
  ]);
  // Cap list at 200 entries
  await kv.ltrim(listKey, 0, 199);
}

export async function markNotificationsRead(walletUserId: string, ids: string[]): Promise<void> {
  const notifs = await Promise.all(ids.map((id) => kv.get<BusinessNotification>(`lm:biz:notif:${id}`)));
  await Promise.all(
    notifs
      .filter((n): n is BusinessNotification => !!n && n.walletUserId === walletUserId)
      .map((n) => kv.set(`lm:biz:notif:${n.id}`, { ...n, read: true })),
  );
}

// ─── Saved Payees ─────────────────────────────────────────────────────────────
// Key scheme:
//   lm:biz:payee:{id}             → SavedPayee JSON
//   lm:biz:payees:{businessId}    → list of payee ids (newest-first)

export async function getSavedPayees(businessAccountId: string): Promise<SavedPayee[]> {
  const ids = await kv.lrange<string>(`lm:biz:payees:${businessAccountId}`, 0, 199);
  if (!ids || ids.length === 0) return [];
  const payees = await Promise.all(ids.map((id) => kv.get<SavedPayee>(`lm:biz:payee:${id}`)));
  return payees.filter(Boolean) as SavedPayee[];
}

export async function getSavedPayeeById(id: string): Promise<SavedPayee | undefined> {
  const payee = await kv.get<SavedPayee>(`lm:biz:payee:${id}`);
  return payee ?? undefined;
}

export async function savePayee(payee: SavedPayee): Promise<void> {
  const listKey = `lm:biz:payees:${payee.businessAccountId}`;
  const existing = await kv.get<SavedPayee>(`lm:biz:payee:${payee.id}`);
  await kv.set(`lm:biz:payee:${payee.id}`, payee);
  if (!existing) {
    await kv.lpush(listKey, payee.id);
  }
}

export async function deletePayee(id: string): Promise<void> {
  const payee = await kv.get<SavedPayee>(`lm:biz:payee:${id}`);
  if (!payee) return;
  await kv.del(`lm:biz:payee:${id}`);
  await kv.lrem(`lm:biz:payees:${payee.businessAccountId}`, 0, id);
}

// ─── Affiliate Profiles ───────────────────────────────────────────────────────
// Key scheme:
//   lm:aff:profile:{walletUserId}        → AffiliateProfile JSON
//   lm:aff:code:{affiliateCode}          → walletUserId (reverse lookup)

export async function getAffiliateProfile(walletUserId: string): Promise<AffiliateProfile | undefined> {
  const p = await kv.get<AffiliateProfile>(`lm:aff:profile:${walletUserId}`);
  return p ?? undefined;
}

export async function getAffiliateProfileByCode(code: string): Promise<AffiliateProfile | undefined> {
  const walletUserId = await kv.get<string>(`lm:aff:code:${code}`);
  if (!walletUserId) return undefined;
  return getAffiliateProfile(walletUserId);
}

export async function saveAffiliateProfile(profile: AffiliateProfile): Promise<void> {
  await Promise.all([
    kv.set(`lm:aff:profile:${profile.walletUserId}`, profile),
    kv.set(`lm:aff:code:${profile.affiliateCode}`, profile.walletUserId),
  ]);
}

// ─── Affiliate Referrals ──────────────────────────────────────────────────────
// Key scheme:
//   lm:aff:referral:{id}                 → AffiliateReferral JSON
//   lm:aff:referrals:{affiliateWUID}     → list of referral ids (newest-first)
//   lm:aff:referred:{referredWUID}       → affiliateWalletUserId

export async function getAffiliateReferrals(affiliateWalletUserId: string): Promise<AffiliateReferral[]> {
  const ids = await kv.lrange<string>(`lm:aff:referrals:${affiliateWalletUserId}`, 0, 199);
  if (!ids || ids.length === 0) return [];
  const items = await Promise.all(ids.map((id) => kv.get<AffiliateReferral>(`lm:aff:referral:${id}`)));
  return items.filter(Boolean) as AffiliateReferral[];
}

export async function getReferralByReferredUser(referredWalletUserId: string): Promise<AffiliateReferral | undefined> {
  const affiliateWUID = await kv.get<string>(`lm:aff:referred:${referredWalletUserId}`);
  if (!affiliateWUID) return undefined;
  const referrals = await getAffiliateReferrals(affiliateWUID);
  return referrals.find((r) => r.referredWalletUserId === referredWalletUserId);
}

export async function saveAffiliateReferral(referral: AffiliateReferral): Promise<void> {
  const listKey = `lm:aff:referrals:${referral.affiliateWalletUserId}`;
  const existing = await kv.get(`lm:aff:referral:${referral.id}`);
  await kv.set(`lm:aff:referral:${referral.id}`, referral);
  await kv.set(`lm:aff:referred:${referral.referredWalletUserId}`, referral.affiliateWalletUserId);
  if (!existing) await kv.lpush(listKey, referral.id);
}

// ─── Affiliate Commissions ────────────────────────────────────────────────────
// Key scheme:
//   lm:aff:commission:{id}               → AffiliateCommission JSON
//   lm:aff:commissions:{affiliateWUID}   → list of commission ids (newest-first)

export async function getAffiliateCommissions(affiliateWalletUserId: string): Promise<AffiliateCommission[]> {
  const ids = await kv.lrange<string>(`lm:aff:commissions:${affiliateWalletUserId}`, 0, 499);
  if (!ids || ids.length === 0) return [];
  const items = await Promise.all(ids.map((id) => kv.get<AffiliateCommission>(`lm:aff:commission:${id}`)));
  return items.filter(Boolean) as AffiliateCommission[];
}

export async function saveAffiliateCommission(commission: AffiliateCommission): Promise<void> {
  const listKey = `lm:aff:commissions:${commission.affiliateWalletUserId}`;
  const existing = await kv.get(`lm:aff:commission:${commission.id}`);
  await kv.set(`lm:aff:commission:${commission.id}`, commission);
  if (!existing) await kv.lpush(listKey, commission.id);
}

// ─── Whitelist ────────────────────────────────────────────────────────────────
// Key scheme:
//   lm:biz:whitelist:{id}           → WhitelistedPayee JSON
//   lm:biz:whitelists:{businessId}  → set of whitelist entry ids

export async function getWhitelistedPayees(businessId: string): Promise<WhitelistedPayee[]> {
  const ids = await kv.smembers<string[]>(`lm:biz:whitelists:${businessId}`);
  if (!ids || ids.length === 0) return [];
  const items = await Promise.all(ids.map((id) => kv.get<WhitelistedPayee>(`lm:biz:whitelist:${id}`)));
  return (items.filter(Boolean) as WhitelistedPayee[]).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function saveWhitelistedPayee(payee: WhitelistedPayee): Promise<void> {
  await kv.set(`lm:biz:whitelist:${payee.id}`, payee);
  await kv.sadd(`lm:biz:whitelists:${payee.businessId}`, payee.id);
}

export async function deleteWhitelistedPayee(id: string, businessId: string): Promise<boolean> {
  const payee = await kv.get<WhitelistedPayee>(`lm:biz:whitelist:${id}`);
  if (!payee || payee.businessId !== businessId) return false;
  await kv.del(`lm:biz:whitelist:${id}`);
  await kv.srem(`lm:biz:whitelists:${businessId}`, id);
  return true;
}

// ─── Creator Outreach: Prospects ──────────────────────────────────────────────
// Key scheme:
//   lm:outreach:prospect:{id}                 → CreatorProspect JSON
//   lm:outreach:prospects                     → list of prospect ids (newest-first)
//   lm:outreach:handle:{platform}:{handle}    → prospect id (dedupe index)

export async function getOutreachProspects(): Promise<CreatorProspect[]> {
  const ids = await kv.lrange<string>('lm:outreach:prospects', 0, 4999);
  if (!ids || ids.length === 0) return [];
  const items = await Promise.all(ids.map((id) => kv.get<CreatorProspect>(`lm:outreach:prospect:${id}`)));
  return items.filter(Boolean) as CreatorProspect[];
}

export async function getOutreachProspectById(id: string): Promise<CreatorProspect | undefined> {
  const p = await kv.get<CreatorProspect>(`lm:outreach:prospect:${id}`);
  return p ?? undefined;
}

export async function getOutreachProspectByHandle(
  platform: OutreachPlatform,
  handle: string,
): Promise<CreatorProspect | undefined> {
  const h = handle.replace(/^@/, '').toLowerCase();
  const id = await kv.get<string>(`lm:outreach:handle:${platform}:${h}`);
  if (!id) return undefined;
  return getOutreachProspectById(id);
}

export async function saveOutreachProspect(prospect: CreatorProspect): Promise<void> {
  const key = `lm:outreach:prospect:${prospect.id}`;
  const existing = await kv.get<CreatorProspect>(key);
  await kv.set(key, prospect);
  await kv.set(`lm:outreach:handle:${prospect.platform}:${prospect.handle}`, prospect.id);
  if (!existing) await kv.lpush('lm:outreach:prospects', prospect.id);
}

// ─── Creator Outreach: Suppression list ───────────────────────────────────────
// Key scheme:
//   lm:outreach:suppress:{value}   → SuppressionEntry JSON
//   lm:outreach:suppressions       → set of values

export async function getSuppressionEntries(): Promise<SuppressionEntry[]> {
  const values = await kv.smembers<string[]>('lm:outreach:suppressions');
  if (!values || values.length === 0) return [];
  const items = await Promise.all(values.map((v) => kv.get<SuppressionEntry>(`lm:outreach:suppress:${v}`)));
  return (items.filter(Boolean) as SuppressionEntry[]).sort(
    (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
  );
}

export async function getSuppressionByValue(value: string): Promise<SuppressionEntry | undefined> {
  const v = value.replace(/^@/, '').toLowerCase();
  const e = await kv.get<SuppressionEntry>(`lm:outreach:suppress:${v}`);
  return e ?? undefined;
}

export async function saveSuppressionEntry(entry: SuppressionEntry): Promise<void> {
  await kv.set(`lm:outreach:suppress:${entry.value}`, entry);
  await kv.sadd('lm:outreach:suppressions', entry.value);
}
