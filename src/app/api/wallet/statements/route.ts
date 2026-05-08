/**
 * GET /api/wallet/statements
 * Returns a list of months for which statements are available,
 * grouped by year (newest first).
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import type { Transaction } from '@/types/wallet';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// Sandbox mock — replace with DB fetch keyed by walletId
function getMockTransactions(): Transaction[] {
  const now = Date.now();
  const day = 86400000;
  return [
    { id: 'tx-001', walletUserId: 'sandbox-wallet-001', type: 'deposit',    status: 'completed', currency: 'GBP', amount: 10000, description: 'Top-up via debit card',           reference: 'DEP-001', loyaltyPointsEarned: 100, createdAt: new Date(now - 1  * day).toISOString(), completedAt: new Date(now - 1  * day).toISOString() },
    { id: 'tx-002', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'GBP', amount: 2500,  description: 'The Lifestyle Club — Entry',      reference: 'PAY-002', loyaltyPointsEarned: 25,  createdAt: new Date(now - 3  * day).toISOString(), completedAt: new Date(now - 3  * day).toISOString() },
    { id: 'tx-003', walletUserId: 'sandbox-wallet-001', type: 'deposit',    status: 'completed', currency: 'EUR', amount: 5000,  description: 'Top-up via bank transfer',        reference: 'DEP-003', loyaltyPointsEarned: 43,  createdAt: new Date(now - 7  * day).toISOString(), completedAt: new Date(now - 7  * day).toISOString() },
    { id: 'tx-004', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'GBP', amount: 4800,  description: 'StyleHub Boutique',               reference: 'PAY-004', loyaltyPointsEarned: 48,  createdAt: new Date(now - 15 * day).toISOString(), completedAt: new Date(now - 15 * day).toISOString() },
    { id: 'tx-005', walletUserId: 'sandbox-wallet-001', type: 'transfer_in',status: 'completed', currency: 'GBP', amount: 25000, description: 'Salary Deposit',                  reference: 'TRF-005', loyaltyPointsEarned: 0,   createdAt: new Date(now - 20 * day).toISOString(), completedAt: new Date(now - 20 * day).toISOString() },
    { id: 'tx-006', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'GBP', amount: 1200,  description: 'Coffee & Co',                     reference: 'PAY-006', loyaltyPointsEarned: 12,  createdAt: new Date(now - 45 * day).toISOString(), completedAt: new Date(now - 45 * day).toISOString() },
    { id: 'tx-007', walletUserId: 'sandbox-wallet-001', type: 'deposit',    status: 'completed', currency: 'GBP', amount: 50000, description: 'Bank transfer deposit',           reference: 'DEP-007', loyaltyPointsEarned: 500, createdAt: new Date(now - 50 * day).toISOString(), completedAt: new Date(now - 50 * day).toISOString() },
    { id: 'tx-008', walletUserId: 'sandbox-wallet-001', type: 'payment',    status: 'completed', currency: 'EUR', amount: 3300,  description: 'La Brasserie Paris',              reference: 'PAY-008', loyaltyPointsEarned: 28,  createdAt: new Date(now - 55 * day).toISOString(), completedAt: new Date(now - 55 * day).toISOString() },
  ];
}

export interface StatementMonth {
  year: number;
  month: number;          // 1-12
  label: string;          // e.g. "May 2026"
  transactionCount: number;
  totalIn: number;        // minor units
  totalOut: number;       // minor units
  currency: string;       // dominant currency
}

export interface StatementsResponse {
  years: {
    year: number;
    months: StatementMonth[];
  }[];
}

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    // TODO: fetch real transactions from DB
    const transactions = getMockTransactions();

    // Group by year+month
    const map = new Map<string, StatementMonth>();
    for (const tx of transactions) {
      if (tx.status !== 'completed') continue;
      const d = new Date(tx.createdAt);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const key = `${year}-${month}`;
      if (!map.has(key)) {
        map.set(key, {
          year, month,
          label: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
          transactionCount: 0,
          totalIn: 0,
          totalOut: 0,
          currency: tx.currency,
        });
      }
      const entry = map.get(key)!;
      entry.transactionCount++;
      const isIn = ['deposit', 'transfer_in', 'refund'].includes(tx.type);
      if (isIn) entry.totalIn += tx.amount;
      else entry.totalOut += tx.amount;
    }

    // Sort months descending, group by year
    const months = Array.from(map.values()).sort((a, b) =>
      b.year !== a.year ? b.year - a.year : b.month - a.month
    );

    const yearMap = new Map<number, StatementMonth[]>();
    for (const m of months) {
      if (!yearMap.has(m.year)) yearMap.set(m.year, []);
      yearMap.get(m.year)!.push(m);
    }

    const years = Array.from(yearMap.entries())
      .sort(([a], [b]) => b - a)
      .map(([year, months]) => ({ year, months }));

    return NextResponse.json({ years } as StatementsResponse);
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
