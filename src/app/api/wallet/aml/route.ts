/**
 * POST /api/wallet/aml
 * Internal AML check endpoint — called before executing transfers.
 * Requires wallet JWT auth (cookie: wallet_session).
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getWalletUserById } from '@/lib/db/file-adapter';
import { checkAML } from '@/lib/aml';
import type { Transaction } from '@/lib/aml';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    // Auth
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    // Body
    const { amount, currency, transactionType } = await req.json();
    if (!amount || !currency || !transactionType) {
      return NextResponse.json({ error: 'amount, currency and transactionType required' }, { status: 400 });
    }
    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ error: 'amount must be a positive number (minor units)' }, { status: 400 });
    }

    // Load user
    const dbUser = await getWalletUserById(walletId);
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Cast stored transactions (the field may not exist on older records)
    const recentTransactions: Transaction[] = (dbUser as unknown as { transactions?: Transaction[] }).transactions ?? [];

    const result = checkAML({
      userId: walletId,
      amount,
      currency,
      transactionType,
      recentTransactions,
      accountCreatedAt: dbUser.walletCreatedDate,
      lastTransactionAt: dbUser.lastTransactionDate ?? null,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error('[wallet/aml]', err);
    return NextResponse.json({ error: 'AML check failed' }, { status: 500 });
  }
}
