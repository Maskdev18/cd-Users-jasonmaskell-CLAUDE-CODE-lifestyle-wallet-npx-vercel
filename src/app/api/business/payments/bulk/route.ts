import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById, savePaymentBatch, saveApproval, getWhitelistedPayees } from '@/lib/business-db';
import { parseCSV, parseExcel, validateAndTransform } from '@/lib/bulk-payment-parser';
import { notifyApprovalRequired } from '@/lib/business-notifications';
import { BulkPaymentBatch, ApprovalRequest } from '@/types/business';

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const account = await getBusinessAccountById(session.businessId);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  if (account.status !== 'active') {
    return NextResponse.json({ error: 'Account is not active' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    const isCSV = file.name.endsWith('.csv') || file.type === 'text/csv';
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    if (!isCSV && !isExcel) {
      return NextResponse.json({ error: 'File must be CSV or Excel (.xlsx)' }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'File size must not exceed 5MB' }, { status: 400 });
    }

    const batchId = `batch_${uuidv4()}`;
    const now = new Date().toISOString();

    // Parse file
    let rows: Array<{ rowNumber: number; data: Record<string, string> }>;
    if (isCSV) {
      const text = await file.text();
      rows = parseCSV(text);
    } else {
      const buffer = Buffer.from(await file.arrayBuffer());
      rows = await parseExcel(buffer);
    }

    if (rows.length === 0) {
      return NextResponse.json({ error: 'File contains no payment rows' }, { status: 400 });
    }
    if (rows.length > 500) {
      return NextResponse.json({ error: 'Maximum 500 payments per batch' }, { status: 400 });
    }

    // Fetch whitelist if enabled
    const whitelist = account.whitelistEnabled ? await getWhitelistedPayees(session.businessId) : [];

    // Validate and transform rows
    const { payments, errors, totalAmount, currency } = validateAndTransform(rows, batchId, {
      whitelist,
      whitelistEnabled: account.whitelistEnabled,
    });

    const hasCriticalErrors = errors.length > 0 && payments.length === 0;
    const status = hasCriticalErrors ? 'validation_failed' : 'pending_approval';

    const batch: BulkPaymentBatch = {
      id: batchId,
      businessAccountId: session.businessId,
      businessName: account.businessName,
      fileName: file.name,
      fileSize: file.size,
      totalPayments: rows.length,
      validPayments: payments.length,
      totalAmount,
      currency,
      status,
      validationErrors: errors,
      payments,
      createdAt: now,
      updatedAt: now,
    };

    await savePaymentBatch(batch);

    // If there are valid payments, create an approval request
    let approvalId: string | undefined;
    if (payments.length > 0 && !hasCriticalErrors) {
      const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const signatories = account.signatories?.map((s) => s.walletUserId) ?? [];
      const minRequired = account.minApprovalsRequired ?? 1;

      const approval: ApprovalRequest = {
        id: `apr_${uuidv4()}`,
        batchId,
        businessAccountId: session.businessId,
        businessName: account.businessName,
        walletUserId: account.walletUserId,
        totalAmount,
        totalPayments: payments.length,
        currency,
        approvalToken: uuidv4(),
        status: 'pending',
        expiresAt: expiry,
        createdAt: now,
        additionalSignatories: signatories,
        minApprovalsRequired: minRequired,
        approvals: [],
      };

      await saveApproval(approval);
      approvalId = approval.id;

      // Notify wallet owner
      await notifyApprovalRequired(approval);

      // Link approval to batch
      batch.approvalId = approvalId;
      await savePaymentBatch(batch);
    }

    return NextResponse.json({
      batchId,
      approvalId,
      status,
      totalRows: rows.length,
      validPayments: payments.length,
      totalAmount,
      currency,
      validationErrors: errors,
      message:
        payments.length > 0
          ? `${payments.length} valid payment${payments.length !== 1 ? 's' : ''} queued. Your wallet owner has been notified to approve.`
          : 'File validation failed — please correct the errors and re-upload.',
    });
  } catch (err) {
    console.error('[business/payments/bulk]', err);
    return NextResponse.json({ error: 'Failed to process file' }, { status: 500 });
  }
}
