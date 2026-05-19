/**
 * GET /api/wallet/open-banking/accounts
 * Returns all accounts across all active connections, plus total GBP balance.
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getWalletUserById } from '@/lib/db/file-adapter';
import { getConnections, getAccounts } from '@/lib/salt-edge';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const dbUser = await getWalletUserById(walletId);
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    if (!dbUser.saltEdgeCustomerId) {
      return NextResponse.json({ accounts: [], totalGBP: 0 });
    }

    const connections = await getConnections(dbUser.saltEdgeCustomerId);
    const activeConnections = connections.filter((c) => c.status === 'active');

    const accountArrays = await Promise.all(
      activeConnections.map((conn) => getAccounts(conn.id)),
    );
    const accounts = accountArrays.flat();

    const totalGBP = accounts
      .filter((a) => a.currency_code === 'GBP')
      .reduce((sum, a) => sum + a.balance, 0);

    return NextResponse.json({ accounts, totalGBP });
  } catch (err) {
    console.error('[open-banking/accounts]', err);
    return NextResponse.json({ error: 'Could not fetch accounts' }, { status: 500 });
  }
}
