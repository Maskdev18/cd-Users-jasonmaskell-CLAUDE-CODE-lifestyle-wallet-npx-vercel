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

function useRedis(): boolean {
  return !!process.env.UPSTASH_REDIS_REST_URL;
}

async function adapter() {
  if (useRedis()) {
    return import('./db/redis-adapter');
  }
  return fileAdapter;
}

// ─── Business Accounts ────────────────────────────────────────────────────────

export async function getBusinessAccounts(): Promise<BusinessAccount[]> {
  return (await adapter()).getBusinessAccounts();
}

export async function getBusinessAccountById(id: string): Promise<BusinessAccount | undefined> {
  return (await adapter()).getBusinessAccountById(id);
}

export async function getBusinessAccountByEmail(email: string): Promise<BusinessAccount | undefined> {
  return (await adapter()).getBusinessAccountByEmail(email);
}

export async function getBusinessAccountByWalletUser(walletUserId: string): Promise<BusinessAccount | undefined> {
  return (await adapter()).getBusinessAccountByWalletUser(walletUserId);
}

export async function saveBusinessAccount(account: BusinessAccount): Promise<void> {
  return (await adapter()).saveBusinessAccount(account);
}

// ─── Payment Batches ──────────────────────────────────────────────────────────

export async function getPaymentBatches(): Promise<BulkPaymentBatch[]> {
  return (await adapter()).getPaymentBatches();
}

export async function getPaymentBatchById(id: string): Promise<BulkPaymentBatch | undefined> {
  return (await adapter()).getPaymentBatchById(id);
}

export async function getPaymentBatchesByBusiness(businessAccountId: string): Promise<BulkPaymentBatch[]> {
  return (await adapter()).getPaymentBatchesByBusiness(businessAccountId);
}

export async function savePaymentBatch(batch: BulkPaymentBatch): Promise<void> {
  return (await adapter()).savePaymentBatch(batch);
}

// ─── Approvals ────────────────────────────────────────────────────────────────

export async function getApprovals(): Promise<ApprovalRequest[]> {
  return (await adapter()).getApprovals();
}

export async function getApprovalById(id: string): Promise<ApprovalRequest | undefined> {
  return (await adapter()).getApprovalById(id);
}

export async function getApprovalByBatchId(batchId: string): Promise<ApprovalRequest | undefined> {
  return (await adapter()).getApprovalByBatchId(batchId);
}

export async function getPendingApprovalsByWalletUser(walletUserId: string): Promise<ApprovalRequest[]> {
  return (await adapter()).getPendingApprovalsByWalletUser(walletUserId);
}

export async function saveApproval(approval: ApprovalRequest): Promise<void> {
  return (await adapter()).saveApproval(approval);
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function getNotifications(): Promise<BusinessNotification[]> {
  return (await adapter()).getNotifications();
}

export async function getNotificationsByWalletUser(walletUserId: string): Promise<BusinessNotification[]> {
  return (await adapter()).getNotificationsByWalletUser(walletUserId);
}

export async function saveNotification(notification: BusinessNotification): Promise<void> {
  return (await adapter()).saveNotification(notification);
}

export async function markNotificationsRead(walletUserId: string, ids: string[]): Promise<void> {
  return (await adapter()).markNotificationsRead(walletUserId, ids);
}

// ─── Saved Payees ──────────────────────────────────────────────────────────────

export async function getSavedPayees(businessAccountId: string): Promise<SavedPayee[]> {
  return (await adapter()).getSavedPayees(businessAccountId);
}

export async function getSavedPayeeById(id: string): Promise<SavedPayee | undefined> {
  return (await adapter()).getSavedPayeeById(id);
}

export async function savePayee(payee: SavedPayee): Promise<void> {
  return (await adapter()).savePayee(payee);
}

export async function deletePayee(id: string): Promise<void> {
  return (await adapter()).deletePayee(id);
}
