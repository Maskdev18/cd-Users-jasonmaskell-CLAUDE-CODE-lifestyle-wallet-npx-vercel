/**
 * Storage router — automatically selects the right adapter based on environment.
 *
 * • Locally (no KV_REST_API_URL set) → file-based JSON storage in /data/
 * • On Vercel (KV_REST_API_URL set)  → Vercel KV (Upstash Redis)
 *
 * All functions are async. Callers must await every call.
 */

import * as fileAdapter from './db/file-adapter';
import type {
  BusinessAccount,
  BulkPaymentBatch,
  ApprovalRequest,
  BusinessNotification,
  SavedPayee,
} from '@/types/business';
import type { WhitelistedPayee } from '@/types/compliance';

function useRedis(): boolean {
  return !!process.env.UPSTASH_REDIS_REST_URL;
}

let redisAdapter: typeof import('./db/redis-adapter') | null = null;
let redisHealthy = true;

async function adapter() {
  if (!useRedis() || !redisHealthy) return fileAdapter;
  if (!redisAdapter) {
    try {
      redisAdapter = await import('./db/redis-adapter');
    } catch {
      redisHealthy = false;
      return fileAdapter;
    }
  }
  return redisAdapter;
}

// Wraps a db call: tries the primary adapter, falls back to fileAdapter on network error
async function withFallback<T>(fn: (a: typeof fileAdapter) => Promise<T>): Promise<T> {
  const a = await adapter();
  if (a === fileAdapter) return fn(fileAdapter);
  try {
    return await fn(a as unknown as typeof fileAdapter);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('fetch') || msg.includes('connect') || msg.includes('ECONNREFUSED')) {
      redisHealthy = false;
      return fn(fileAdapter);
    }
    throw err;
  }
}

// ─── Business Accounts ────────────────────────────────────────────────────────

export async function getBusinessAccounts(): Promise<BusinessAccount[]> {
  return withFallback((a) => a.getBusinessAccounts());
}

export async function getBusinessAccountById(id: string): Promise<BusinessAccount | undefined> {
  return withFallback((a) => a.getBusinessAccountById(id));
}

export async function getBusinessAccountByEmail(email: string): Promise<BusinessAccount | undefined> {
  return withFallback((a) => a.getBusinessAccountByEmail(email));
}

export async function getBusinessAccountByWalletUser(walletUserId: string): Promise<BusinessAccount | undefined> {
  return withFallback((a) => a.getBusinessAccountByWalletUser(walletUserId));
}

export async function saveBusinessAccount(account: BusinessAccount): Promise<void> {
  return withFallback((a) => a.saveBusinessAccount(account));
}

// ─── Payment Batches ──────────────────────────────────────────────────────────

export async function getPaymentBatches(): Promise<BulkPaymentBatch[]> {
  return withFallback((a) => a.getPaymentBatches());
}

export async function getPaymentBatchById(id: string): Promise<BulkPaymentBatch | undefined> {
  return withFallback((a) => a.getPaymentBatchById(id));
}

export async function getPaymentBatchesByBusiness(businessAccountId: string): Promise<BulkPaymentBatch[]> {
  return withFallback((a) => a.getPaymentBatchesByBusiness(businessAccountId));
}

export async function savePaymentBatch(batch: BulkPaymentBatch): Promise<void> {
  return withFallback((a) => a.savePaymentBatch(batch));
}

// ─── Approvals ────────────────────────────────────────────────────────────────

export async function getApprovals(): Promise<ApprovalRequest[]> {
  return withFallback((a) => a.getApprovals());
}

export async function getApprovalById(id: string): Promise<ApprovalRequest | undefined> {
  return withFallback((a) => a.getApprovalById(id));
}

export async function getApprovalByBatchId(batchId: string): Promise<ApprovalRequest | undefined> {
  return withFallback((a) => a.getApprovalByBatchId(batchId));
}

export async function getPendingApprovalsByWalletUser(walletUserId: string): Promise<ApprovalRequest[]> {
  return withFallback((a) => a.getPendingApprovalsByWalletUser(walletUserId));
}

export async function saveApproval(approval: ApprovalRequest): Promise<void> {
  return withFallback((a) => a.saveApproval(approval));
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function getNotifications(): Promise<BusinessNotification[]> {
  return withFallback((a) => a.getNotifications());
}

export async function getNotificationsByWalletUser(walletUserId: string): Promise<BusinessNotification[]> {
  return withFallback((a) => a.getNotificationsByWalletUser(walletUserId));
}

export async function saveNotification(notification: BusinessNotification): Promise<void> {
  return withFallback((a) => a.saveNotification(notification));
}

export async function markNotificationsRead(walletUserId: string, ids: string[]): Promise<void> {
  return withFallback((a) => a.markNotificationsRead(walletUserId, ids));
}

// ─── Saved Payees ──────────────────────────────────────────────────────────────

export async function getSavedPayees(businessAccountId: string): Promise<SavedPayee[]> {
  return withFallback((a) => a.getSavedPayees(businessAccountId));
}

export async function getSavedPayeeById(id: string): Promise<SavedPayee | undefined> {
  return withFallback((a) => a.getSavedPayeeById(id));
}

export async function savePayee(payee: SavedPayee): Promise<void> {
  return withFallback((a) => a.savePayee(payee));
}

export async function deletePayee(id: string): Promise<void> {
  return withFallback((a) => a.deletePayee(id));
}

// ─── Whitelist ────────────────────────────────────────────────────────────────

export async function getWhitelistedPayees(businessId: string): Promise<WhitelistedPayee[]> {
  return withFallback((a) => a.getWhitelistedPayees(businessId));
}

export async function saveWhitelistedPayee(payee: WhitelistedPayee): Promise<void> {
  return withFallback((a) => a.saveWhitelistedPayee(payee));
}

export async function deleteWhitelistedPayee(id: string, businessId: string): Promise<boolean> {
  return withFallback((a) => a.deleteWhitelistedPayee(id, businessId));
}
