/**
 * GET /api/wallet/transactions
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import type { Transaction } from '@/types/wallet';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const url = new URL(req.url);
    const limit = parseInt(url.searchParams.get('limit') ?? '20');

    // TODO: Fetch from database / micro wallet partner API
    // Sandbox mock transactions:
    const transactions: Transaction[] = [
      {
        id: 'tx-001',
        walletUserId: 'sandbox-wallet-001',
        type: 'deposit',
        status: 'completed',
        currency: 'GBP',
        amount: 10000,
        description: 'Top-up via debit card',
        reference: 'DEP-001',
        loyaltyPointsEarned: 100,
        createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'tx-002',
        walletUserId: 'sandbox-wallet-001',
        type: 'payment',
        status: 'completed',
        currency: 'GBP',
        amount: 2500,
        description: 'The Lifestyle Club — Entry',
        reference: 'PAY-002',
        merchantName: 'The Lifestyle Club',
        loyaltyPointsEarned: 25,
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        completedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'tx-003',
        walletUserId: 'sandbox-wallet-001',
        type: 'deposit',
        status: 'completed',
        currency: 'EUR',
        amount: 5000,
        description: 'Top-up via bank transfer',
        reference: 'DEP-003',
        loyaltyPointsEarned: 43,
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        completedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ];

    return NextResponse.json({ transactions: transactions.slice(0, limit) });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
