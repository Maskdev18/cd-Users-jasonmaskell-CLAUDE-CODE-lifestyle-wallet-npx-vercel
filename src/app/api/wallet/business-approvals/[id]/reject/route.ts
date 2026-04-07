import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import {
  getApprovalById,
  saveApproval,
  getPaymentBatchById,
  savePaymentBatch,
} from '@/lib/business-db';
import { notifyPaymentResult } from '@/lib/business-notifications';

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

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const session = await getWalletSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const approval = await getApprovalById(params.id);
  if (!approval) {
    return NextResponse.json({ error: 'Approval request not found' }, { status: 404 });
  }
  if (approval.walletUserId !== session.walletId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (approval.status !== 'pending') {
    return NextResponse.json({ error: `Approval is already ${approval.status}` }, { status: 409 });
  }

  const body = await req.json().catch(() => ({}));
  const reason = body.reason || 'Rejected by wallet owner';
  const now = new Date().toISOString();

  approval.status = 'rejected';
  approval.respondedAt = now;
  await saveApproval(approval);

  const batch = await getPaymentBatchById(approval.batchId);
  if (batch) {
    batch.status = 'rejected';
    batch.rejectedAt = now;
    batch.rejectionReason = reason;
    batch.updatedAt = now;
    await savePaymentBatch(batch);

    // Notify wallet owner of rejection confirmation
    await notifyPaymentResult(
      session.walletId,
      batch.businessName,
      batch.validPayments,
      batch.totalAmount,
      batch.currency,
      'failed',
      0,
      batch.validPayments,
    );
  }

  return NextResponse.json({
    success: true,
    message: 'Payments rejected.',
    batchId: approval.batchId,
  });
}
