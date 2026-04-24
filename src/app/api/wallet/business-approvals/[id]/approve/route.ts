import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import {
  getApprovalById,
  saveApproval,
  getPaymentBatchById,
  savePaymentBatch,
} from '@/lib/business-db';
import { executeBatch } from '@/lib/payment-executor';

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
  _req: NextRequest,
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

  // Check this user is authorised to approve (primary or additional signatory)
  const canApprove =
    approval.walletUserId === session.walletId ||
    approval.additionalSignatories?.includes(session.walletId);
  if (!canApprove) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!['pending', 'partially_approved'].includes(approval.status)) {
    return NextResponse.json({ error: `Approval is already ${approval.status}` }, { status: 409 });
  }
  if (new Date(approval.expiresAt) < new Date()) {
    approval.status = 'expired';
    await saveApproval(approval);
    return NextResponse.json({ error: 'Approval request has expired' }, { status: 410 });
  }

  // Prevent double-approval by the same signatory
  const alreadyApproved = approval.approvals?.some((a) => a.walletUserId === session.walletId);
  if (alreadyApproved) {
    return NextResponse.json({ error: 'You have already approved this request' }, { status: 409 });
  }

  const now = new Date().toISOString();

  // Record this approval
  if (!approval.approvals) approval.approvals = [];
  approval.approvals.push({ walletUserId: session.walletId, approvedAt: now });

  const minRequired = approval.minApprovalsRequired ?? 1;
  const approvalCount = approval.approvals.length;

  if (approvalCount >= minRequired) {
    approval.status = 'approved';
    approval.respondedAt = now;
    await saveApproval(approval);

    const batch = await getPaymentBatchById(approval.batchId);
    if (batch) {
      batch.status = 'approved';
      batch.approvedAt = now;
      batch.approvedByWalletUserId = session.walletId;
      batch.updatedAt = now;
      await savePaymentBatch(batch);
    }

    executeBatch(approval.batchId, session.walletId).catch((err) =>
      console.error('[approve] executeBatch error:', err),
    );

    return NextResponse.json({
      success: true,
      message: 'Payments approved. Processing has started.',
      batchId: approval.batchId,
      approvalCount,
      minRequired,
    });
  } else {
    approval.status = 'partially_approved';
    await saveApproval(approval);

    return NextResponse.json({
      success: true,
      message: `Your approval has been recorded. ${minRequired - approvalCount} more approval(s) required before payments are released.`,
      batchId: approval.batchId,
      approvalCount,
      minRequired,
      partiallyApproved: true,
    });
  }
}
