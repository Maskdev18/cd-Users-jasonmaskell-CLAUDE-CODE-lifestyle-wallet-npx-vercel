import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById, savePaymentBatch, saveApproval, savePayee, getSavedPayeeById } from '@/lib/business-db';
import { notifyApprovalRequired } from '@/lib/business-notifications';
import { BulkPayment, BulkPaymentBatch, ApprovalRequest, SavedPayee } from '@/types/business';

function validateSortCode(sc: string) {
  return /^\d{6}$/.test(sc.replace(/-/g, ''));
}

function validateIBAN(iban: string) {
  return /^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(iban.replace(/\s/g, '').toUpperCase());
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  if (account.status !== 'active') return NextResponse.json({ error: 'Account not active' }, { status: 403 });

  const body = await req.json();
  const {
    recipientName,
    paymentType,
    accountNumber,
    sortCode,
    iban,
    bic,
    walletId,
    amount, // minor units (pence / cents) as number
    currency,
    reference,
    description,
    saveAsPayee,
    payeeId,
  } = body;

  // ── Validation ────────────────────────────────────────────────────────────
  const errors: string[] = [];

  if (!recipientName?.trim()) errors.push('Recipient name is required');
  if (!['faster_payments', 'sepa', 'wallet_transfer'].includes(paymentType)) errors.push('Invalid payment type');
  if (!['GBP', 'EUR'].includes(currency)) errors.push('Currency must be GBP or EUR');

  const amountNum = typeof amount === 'number' ? amount : parseInt(amount, 10);
  if (isNaN(amountNum) || amountNum <= 0) errors.push('Amount must be a positive number');
  if (amountNum > 1_000_000) errors.push('Single payment limit is £/€10,000');

  if (!reference?.trim()) errors.push('Reference is required');
  if (reference?.trim().length > 18) errors.push('Reference must not exceed 18 characters');

  if (paymentType === 'faster_payments') {
    if (!accountNumber?.trim()) errors.push('Account number is required');
    const sc = sortCode?.replace(/-/g, '') || '';
    if (!validateSortCode(sc)) errors.push('Sort code must be 6 digits');
  } else if (paymentType === 'sepa') {
    if (!iban?.trim() || !validateIBAN(iban)) errors.push('Valid IBAN is required');
  } else if (paymentType === 'wallet_transfer') {
    if (!walletId?.trim()) errors.push('Wallet ID is required');
  }

  if (errors.length > 0) {
    return NextResponse.json({ error: errors.join('. ') }, { status: 400 });
  }

  const now = new Date().toISOString();
  const batchId = `batch_${uuidv4()}`;
  const paymentId = `pay_${uuidv4()}`;

  const payment: BulkPayment = {
    id: paymentId,
    batchId,
    rowNumber: 1,
    recipientName: recipientName.trim(),
    recipientAccountNumber: accountNumber?.trim(),
    recipientSortCode: sortCode?.replace(/-/g, '').trim(),
    recipientIBAN: iban?.trim().toUpperCase().replace(/\s/g, ''),
    recipientBIC: bic?.trim().toUpperCase(),
    recipientWalletId: walletId?.trim(),
    amount: amountNum,
    currency,
    reference: reference.trim(),
    description: description?.trim(),
    paymentType,
    status: 'pending',
  };

  const batch: BulkPaymentBatch = {
    id: batchId,
    businessAccountId: session.businessId,
    businessName: account.businessName,
    fileName: `Single payment — ${recipientName.trim()}`,
    fileSize: 0,
    totalPayments: 1,
    validPayments: 1,
    totalAmount: amountNum,
    currency,
    status: 'pending_approval',
    validationErrors: [],
    payments: [payment],
    createdAt: now,
    updatedAt: now,
  };

  await savePaymentBatch(batch);

  // Create approval request
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const approval: ApprovalRequest = {
    id: `apr_${uuidv4()}`,
    batchId,
    businessAccountId: session.businessId,
    businessName: account.businessName,
    walletUserId: account.walletUserId,
    totalAmount: amountNum,
    totalPayments: 1,
    currency,
    approvalToken: uuidv4(),
    status: 'pending',
    expiresAt: expiry,
    createdAt: now,
    additionalSignatories: account.signatories?.map((s) => s.walletUserId) ?? [],
    minApprovalsRequired: account.minApprovalsRequired ?? 1,
    approvals: [],
  };

  await saveApproval(approval);
  await notifyApprovalRequired(approval);

  batch.approvalId = approval.id;
  await savePaymentBatch(batch);

  // Optionally save payee
  if (saveAsPayee) {
    const payee: SavedPayee = {
      id: payeeId || `payee_${uuidv4()}`,
      businessAccountId: session.businessId,
      name: recipientName.trim(),
      paymentType,
      accountNumber: accountNumber?.trim(),
      sortCode: sortCode?.replace(/-/g, '').trim(),
      iban: iban?.trim().toUpperCase().replace(/\s/g, ''),
      bic: bic?.trim().toUpperCase(),
      walletId: walletId?.trim(),
      defaultReference: reference.trim(),
      currency,
      createdAt: payeeId ? (await getSavedPayeeById(payeeId))?.createdAt || now : now,
      updatedAt: now,
    };
    await savePayee(payee);
  }

  return NextResponse.json({
    batchId,
    approvalId: approval.id,
    status: 'pending_approval',
    message: 'Payment queued. Your wallet owner has been notified to approve.',
  });
}
