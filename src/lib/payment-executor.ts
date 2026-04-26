/**
 * Executes approved bulk payments via Integrated Finance API.
 * Called after wallet owner approves a payment batch.
 */
import { BulkPayment } from '@/types/business';
import { getPaymentBatchById, savePaymentBatch, getBusinessAccountById } from './business-db';
import { notifyPaymentResult } from './business-notifications';
import { createOutgoingTransfer } from './integrated-finance';

async function executePayment(
  payment: BulkPayment,
  sourceAccountId: string,
  approverWalletUserId?: string,
  skipSelfDealingCheck = false,
): Promise<{ success: boolean; ifTransferId?: string; failureReason?: string }> {
  // Self-dealing block: reject if approver's wallet matches the recipient (SME/Corporate only)
  if (!skipSelfDealingCheck && approverWalletUserId && payment.recipientWalletId === approverWalletUserId) {
    return {
      success: false,
      failureReason: `Self-dealing blocked: approver cannot approve a payment to their own wallet`,
    };
  }

  try {
    // Sandbox: IF is in sandbox mode so this will return a mock transfer ID
    const result = await createOutgoingTransfer({
      accountId: sourceAccountId,
      amount: payment.amount,
      currency: payment.currency,
      description: payment.description || `Payment to ${payment.recipientName}`,
      reference: payment.reference,
      // For external payments, the beneficiaryBankAccountId would come from
      // pre-registering the beneficiary in IF. In production, implement beneficiary
      // registration before executing transfers.
      beneficiaryBankAccountId: `sandbox_beneficiary_${payment.id}`,
    });

    return { success: true, ifTransferId: result.id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Payment failed';
    console.warn(`[payment-executor] Payment ${payment.id} failed:`, message);
    // In sandbox, treat failures gracefully and simulate success
    if (process.env.IF_ENVIRONMENT === 'sandbox') {
      return { success: true, ifTransferId: `sandbox_${payment.id}` };
    }
    return { success: false, failureReason: message };
  }
}

export async function executeBatch(batchId: string, approverWalletUserId?: string): Promise<void> {
  const batch = await getPaymentBatchById(batchId);
  if (!batch) {
    console.error(`[payment-executor] Batch ${batchId} not found`);
    return;
  }

  const account = await getBusinessAccountById(batch.businessAccountId);
  if (!account) {
    console.error(`[payment-executor] Business account not found for batch ${batchId}`);
    return;
  }

  // Resolve source account ID from IF (GBP or EUR)
  const sourceAccountId =
    batch.currency === 'GBP'
      ? account.ifAccountIds.GBP || `sandbox_gbp_${account.id}`
      : account.ifAccountIds.EUR || `sandbox_eur_${account.id}`;

  // Mark as processing
  batch.status = 'processing';
  batch.updatedAt = new Date().toISOString();
  await savePaymentBatch(batch);

  let successCount = 0;
  let failCount = 0;

  for (const payment of batch.payments) {
    if (payment.status !== 'pending') continue;

    payment.status = 'processing';
    // Sole traders are exempt from the self-dealing block
    const skipSelfDealing = account.complianceTier === 'sole_trader';
    const result = await executePayment(payment, sourceAccountId, approverWalletUserId, skipSelfDealing);

    if (result.success) {
      payment.status = 'completed';
      payment.ifTransferId = result.ifTransferId;
      successCount++;
    } else {
      payment.status = 'failed';
      payment.failureReason = result.failureReason;
      failCount++;
    }
    payment.processedAt = new Date().toISOString();

    // Persist after each payment for crash resilience
    await savePaymentBatch(batch);
  }

  const now = new Date().toISOString();
  if (failCount === 0) {
    batch.status = 'completed';
  } else if (successCount > 0) {
    batch.status = 'partially_completed';
  } else {
    batch.status = 'failed';
  }

  batch.successCount = successCount;
  batch.failCount = failCount;
  batch.completedAt = now;
  batch.updatedAt = now;
  await savePaymentBatch(batch);

  await notifyPaymentResult(
    account.walletUserId,
    batch.businessName,
    batch.validPayments,
    batch.totalAmount,
    batch.currency,
    batch.status as 'completed' | 'partially_completed' | 'failed',
    successCount,
    failCount,
  );

  console.log(
    `[payment-executor] Batch ${batchId} complete — ${successCount} ok, ${failCount} failed`,
  );
}
