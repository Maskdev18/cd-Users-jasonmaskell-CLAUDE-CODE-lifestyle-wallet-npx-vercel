/**
 * GET /api/business/statements/download?year=YYYY&month=MM&format=csv
 * Returns a downloadable CSV statement for the business account.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById, getPaymentBatchesByBusiness } from '@/lib/business-db';
import type { BulkPayment } from '@/types/business';

function fmtAmount(amount: number) {
  return (amount / 100).toFixed(2);
}

function toCSV(payments: { payment: BulkPayment; batchRef: string; completedAt: string }[], year: number, month: number, businessName: string): string {
  const monthLabel = new Date(year, month - 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const lines: string[] = [
    `# Lifestyle Money Business Statement — ${businessName}`,
    `# Period: ${monthLabel}`,
    `# Generated: ${new Date().toISOString()}`,
    ``,
    `Date,Time,Batch Reference,Payment Reference,Recipient,Type,Currency,Amount,Status`,
  ];
  for (const { payment, batchRef, completedAt } of payments) {
    const d = new Date(completedAt);
    const date = d.toLocaleDateString('en-GB');
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const recipient = `"${payment.recipientName.replace(/"/g, '""')}"`;
    lines.push(`${date},${time},${batchRef},${payment.reference},${recipient},${payment.paymentType},${payment.currency},${fmtAmount(payment.amount)},${payment.status}`);
  }
  return lines.join('\n');
}

export async function GET(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const year   = parseInt(searchParams.get('year')  ?? '');
  const month  = parseInt(searchParams.get('month') ?? '');
  const format = searchParams.get('format') ?? 'csv';

  if (!year || !month || month < 1 || month > 12) {
    return NextResponse.json({ error: 'year and month (1–12) required' }, { status: 400 });
  }
  if (format !== 'csv') {
    return NextResponse.json({ error: 'format must be csv (use the PDF print page for PDF)' }, { status: 400 });
  }

  const batches = await getPaymentBatchesByBusiness(session.businessId);
  const rows: { payment: BulkPayment; batchRef: string; completedAt: string }[] = [];

  for (const batch of batches) {
    if (!['completed', 'partially_completed'].includes(batch.status)) continue;
    const completedAt = batch.completedAt ?? batch.updatedAt ?? batch.createdAt;
    const d = new Date(completedAt);
    if (d.getFullYear() !== year || d.getMonth() + 1 !== month) continue;
    for (const payment of batch.payments ?? []) {
      if (payment.status === 'completed') {
        rows.push({ payment, batchRef: batch.id.slice(0, 12), completedAt });
      }
    }
  }

  rows.sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

  const monthStr = String(month).padStart(2, '0');
  const filename = `lifestyle-money-business-statement-${year}-${monthStr}.csv`;
  const csv      = toCSV(rows, year, month, account.businessName);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
