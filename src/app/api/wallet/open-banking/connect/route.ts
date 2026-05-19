/**
 * POST /api/wallet/open-banking/connect
 * Creates a Salt Edge Connect session and returns the connect URL.
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getWalletUserById, saveWalletUser } from '@/lib/db/file-adapter';
import { createOrGetCustomer, createConnectSession } from '@/lib/salt-edge';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const dbUser = await getWalletUserById(walletId);
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Get or create Salt Edge customer
    let { saltEdgeCustomerId } = dbUser;
    if (!saltEdgeCustomerId) {
      saltEdgeCustomerId = await createOrGetCustomer(walletId);
      await saveWalletUser({ ...dbUser, saltEdgeCustomerId });
    }

    const returnTo = `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://lifestyle-wallet.vercel.app'}/dashboard?ob=connected`;
    const connectUrl = await createConnectSession(saltEdgeCustomerId, returnTo);

    return NextResponse.json({ success: true, connectUrl });
  } catch (err) {
    console.error('[open-banking/connect]', err);
    return NextResponse.json({ error: 'Could not create connect session' }, { status: 500 });
  }
}
