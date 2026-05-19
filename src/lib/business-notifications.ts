import { ApprovalRequest, BusinessNotification } from '@/types/business';
import { v4 as uuidv4 } from 'uuid';
import { saveNotification } from './business-db';
import { getWalletUserById } from './db/file-adapter';
import { sendBulkPaymentApprovalEmail, sendBulkPaymentCompletedEmail } from './email';
import { sendBulkPaymentApprovalSMS } from './sms';
import { pushApprovalRequired, pushApprovalCompleted } from './push';

function fmt(amountMinor: number, currency: 'GBP' | 'EUR'): string {
  const symbol = currency === 'GBP' ? '£' : '€';
  return `${symbol}${(amountMinor / 100).toFixed(2)}`;
}

export async function notifyApprovalRequired(approval: ApprovalRequest): Promise<void> {
  const notification: BusinessNotification = {
    id: uuidv4(),
    walletUserId: approval.walletUserId,
    type: 'payment_approval_required',
    title: 'Payment Approval Required',
    body: `${approval.businessName} needs your approval for ${approval.totalPayments} payment${approval.totalPayments !== 1 ? 's' : ''} totalling ${fmt(approval.totalAmount, approval.currency)}. Expires in 24 hours.`,
    data: {
      approvalId: approval.id,
      batchId: approval.batchId,
      businessName: approval.businessName,
      totalAmount: String(approval.totalAmount),
      totalPayments: String(approval.totalPayments),
      currency: approval.currency,
      expiresAt: approval.expiresAt,
    },
    read: false,
    createdAt: new Date().toISOString(),
  };

  await saveNotification(notification);

  console.log(`[notifications] Approval notification stored for wallet user ${approval.walletUserId}`);

  // Send push notification for approval required
  try {
    await pushApprovalRequired(approval.walletUserId, {
      businessName: approval.businessName,
      totalAmount: fmt(approval.totalAmount, approval.currency),
      currency: approval.currency,
    });
  } catch (pushErr) {
    console.error('[notifications] pushApprovalRequired failed:', pushErr);
  }

  // Send approval request email + SMS to wallet owner
  try {
    const walletUser = await getWalletUserById(approval.walletUserId);
    if (walletUser?.email) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle.money';
      await sendBulkPaymentApprovalEmail(walletUser.email, {
        firstName: walletUser.firstName ?? 'there',
        businessName: approval.businessName,
        totalAmount: fmt(approval.totalAmount, approval.currency),
        currency: approval.currency,
        recipientCount: approval.totalPayments,
        approvalUrl: `${appUrl}/approvals`,
      });
    }
    if (walletUser?.phone) {
      await sendBulkPaymentApprovalSMS(walletUser.phone, {
        businessName: approval.businessName,
        totalAmount: fmt(approval.totalAmount, approval.currency),
        currency: approval.currency,
        recipientCount: approval.totalPayments,
      });
    }
  } catch (emailErr) {
    console.error('[notifications] sendBulkPaymentApprovalEmail/SMS failed:', emailErr);
  }
}

export async function notifyPaymentResult(
  walletUserId: string,
  businessName: string,
  totalPayments: number,
  totalAmount: number,
  currency: 'GBP' | 'EUR',
  status: 'completed' | 'partially_completed' | 'failed',
  successCount?: number,
  failCount?: number,
): Promise<void> {
  const typeMap = {
    completed: 'payment_completed' as const,
    partially_completed: 'payment_partially_completed' as const,
    failed: 'payment_failed' as const,
  };

  const titleMap = {
    completed: 'Payments Completed',
    partially_completed: 'Payments Partially Completed',
    failed: 'Payments Failed',
  };

  let body = `${totalPayments} payment${totalPayments !== 1 ? 's' : ''} from ${businessName} (${fmt(totalAmount, currency)}) `;
  if (status === 'completed') body += 'processed successfully.';
  else if (status === 'partially_completed') body += `partially processed — ${successCount} succeeded, ${failCount} failed.`;
  else body += 'failed to process. Please contact support.';

  const notification: BusinessNotification = {
    id: uuidv4(),
    walletUserId,
    type: typeMap[status],
    title: titleMap[status],
    body,
    data: {
      businessName,
      totalAmount: String(totalAmount),
      totalPayments: String(totalPayments),
      currency,
      status,
      successCount: String(successCount ?? 0),
      failCount: String(failCount ?? 0),
    },
    read: false,
    createdAt: new Date().toISOString(),
  };

  await saveNotification(notification);

  // Send push notification for payment result
  try {
    await pushApprovalCompleted(walletUserId, {
      approved: status === 'completed',
      businessName,
    });
  } catch (pushErr) {
    console.error('[notifications] pushApprovalCompleted failed:', pushErr);
  }

  // Send completion email to wallet owner for completed batches
  if (status === 'completed') {
    try {
      const walletUser = await getWalletUserById(walletUserId);
      if (walletUser?.email) {
        await sendBulkPaymentCompletedEmail(walletUser.email, {
          businessName,
          totalAmount: fmt(totalAmount, currency),
          currency,
          recipientCount: totalPayments,
          batchRef: `BATCH-${Date.now()}`,
        });
      }
    } catch (emailErr) {
      console.error('[notifications] sendBulkPaymentCompletedEmail failed:', emailErr);
    }
  }
}
