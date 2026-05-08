/**
 * GET /api/wallet/statements/download?year=YYYY&month=MM&format=csv
 * Returns a downloadable statement file for the given month.
 * PDF is handled client-side via the /statements/print page.
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import type { Transaction } from '@/types/wallet';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

function getMockTransactions(): Transaction[] {
  const now = Date.now();
  const day = 86400000;
  return [
    { id: 'tx-001', walletUserId: 'sandbox-wallet-001', type: 'deposit',    status: 'completed', currency: 'GBP', amount: 10000, description: 'Top-up via debit card',      reference: 'DEP-001', loyaltyPointsEarned: 100, createdAt: new Date(now - 1  * day).toISOString(), completedAt: new Date(now - 1  * day).toISOString() },
    { id: 'tx-002', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'GBP', amount: 2500,  description: 'The Lifestyle Club — Entry', reference: 'PAY-002', loyaltyPointsEarned: 25,  createdAt: new Date(now - 3  * day).toISOString(), completedAt: new Date(now - 3  * day).toISOString() },
    { id: 'tx-003', walletUserId: 'sandbox-wallet-001', type: 'deposit',    status: 'completed', currency: 'EUR', amount: 5000,  description: 'Top-up via bank transfer',   reference: 'DEP-003', loyaltyPointsEarned: 43,  createdAt: new Date(now - 7  * day).toISOString(), completedAt: new Date(now - 7  * day).toISOString() },
    { id: 'tx-004', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'GBP', amount: 4800,  description: 'StyleHub Boutique',          reference: 'PAY-004', loyaltyPointsEarned: 48,  createdAt: new Date(now - 15 * day).toISOString(), completedAt: new Date(now - 15 * day).toISOString() },
    { id: 'tx-005', walletUserId: 'sandbox-wallet-001', type: 'transfer_in',status: 'completed', currency: 'GBP', amount: 25000, description: 'Salary Deposit',             reference: 'TRF-005', loyaltyPointsEarned: 0,   createdAt: new Date(now - 20 * day).toISOString(), completedAt: new Date(now - 20 * day).toISOString() },
    { id: 'tx-006', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'GBP', amount: 1200,  description: 'Coffee & Co',                reference: 'PAY-006', loyaltyPointsEarned: 12,  createdAt: new Date(now - 45 * day).toISOString(), completedAt: new Date(now - 45 * day).toISOString() },
    { id: 'tx-007', walletUserId: 'sandbox-wallet-001', type: 'deposit',    status: 'completed', currency: 'GBP', amount: 50000, description: 'Bank transfer deposit',      reference: 'DEP-007', loyaltyPointsEarned: 500, createdAt: new Date(now - 50 * day).toISOString(), completedAt: new Date(now - 50 * day).toISOString() },
    { id: 'tx-008', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'EUR', amount: 3300,  description: 'La Brasserie Paris',         reference: 'PAY-008', loyaltyPointsEarned: 28,  createdAt: new Date(now - 55 * day).toISOString(), completedAt: new Date(now - 55 * day).toISOString() },
  ];
}

function isIncoming(type: Transaction['type']) {
  return ['deposit', 'transfer_in', 'refund'].includes(type);
}

function fmtAmount(amount: number) {
  return (amount / 100).toFixed(2);
}

function toCSV(transactions: Transaction[], year: number, month: number, accountName: string): string {
  const monthLabel = new Date(year, month - 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const lines: string[] = [
    `# Lifestyle Money Statement — ${accountName}`,
    `# Period: ${monthLabel}`,
    `# Generated: ${new Date().toISOString()}`,
    ``,
    `Date,Time,Reference,Description,Type,Currency,Money In,Money Out,Points Earned`,
  ];
  for (const tx of transactions) {
    const d = new Date(tx.createdAt);
    const date = d.toLocaleDateString('en-GB');
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const incoming = isIncoming(tx.type);
    const moneyIn  = incoming ? fmtAmount(tx.amount) : '';
    const moneyOut = incoming ? '' : fmtAmount(tx.amount);
    const desc = `"${tx.description.replace(/"/g, '""')}"`;
    lines.push(`${date},${time},${tx.reference},${desc},${tx.type},${tx.currency},${moneyIn},${moneyOut},${tx.loyaltyPointsEarned ?? 0}`);
  }
  return lines.join('\n');
}

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);

    const { searchParams } = new URL(req.url);
    const year   = parseInt(searchParams.get('year')   ?? '');
    const month  = parseInt(searchParams.get('month')  ?? '');
    const format = searchParams.get('format') ?? 'csv';

    if (!year || !month || month < 1 || month > 12) {
      return NextResponse.json({ error: 'year and month (1–12) required' }, { status: 400 });
    }
    if (!['csv'].includes(format)) {
      return NextResponse.json({ error: 'format must be csv (use the PDF print page for PDF)' }, { status: 400 });
    }

    // Filter transactions to the requested month
    // TODO: fetch from DB using payload.walletId
    const all = getMockTransactions();
    const txs = all.filter((tx) => {
      const d = new Date(tx.createdAt);
      return d.getFullYear() === year && d.getMonth() + 1 === month && tx.status === 'completed';
    }).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const accountName = (payload.firstName ?? '') + ' ' + (payload.lastName ?? '');
    const monthStr    = String(month).padStart(2, '0');
    const filename    = `lifestyle-money-statement-${year}-${monthStr}.csv`;

    const csv = toCSV(txs, year, month, accountName.trim() || 'Personal Account');

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
