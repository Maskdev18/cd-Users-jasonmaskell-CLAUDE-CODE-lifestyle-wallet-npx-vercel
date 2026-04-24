/**
 * Wallet owner polls this to see pending business payment approvals.
 * Uses the existing wallet JWT session.
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { getPendingApprovalsByWalletUser, getPaymentBatchById } from '@/lib/business-db';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'lifestyle-wallet-jwt-secret-change-in-production',
);

async function getWalletSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get('wallet_session')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as { walletId: string; email: string };
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getWalletSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const pendingApprovals = await getPendingApprovalsByWalletUser(session.walletId);

  const enriched = await Promise.all(
    pendingApprovals.map(async (approval) => {
      const batch = await getPaymentBatchById(approval.batchId);
      return {
        id: approval.id,
        batchId: approval.batchId,
        businessName: approval.businessName,
        totalAmount: approval.totalAmount,
        totalPayments: approval.totalPayments,
        currency: approval.currency,
        status: approval.status,
        expiresAt: approval.expiresAt,
        createdAt: approval.createdAt,
        payments: batch?.payments.map((p) => ({
          recipientName: p.recipientName,
          amount: p.amount,
          currency: p.currency,
          reference: p.reference,
          paymentType: p.paymentType,
          recipientWalletId: p.recipientWalletId,
        })) || [],
        minApprovalsRequired: approval.minApprovalsRequired ?? 1,
        approvals: approval.approvals ?? [],
      };
    }),
  );

  return NextResponse.json({ approvals: enriched });
}
