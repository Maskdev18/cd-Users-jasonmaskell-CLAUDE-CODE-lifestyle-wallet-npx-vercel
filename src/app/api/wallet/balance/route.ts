/**
 * GET /api/wallet/balance
 * Returns live GBP + EUR balances pulled directly from Integrated Finance
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getLiveBalances } from '@/lib/integrated-finance';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    // TODO: Fetch IF account IDs from your database for this user
    // const user = await db.walletUsers.findById(payload.walletId)
    // Sandbox: use placeholder IDs (mock returns sandbox data)
    const gbpAccountId = 'sandbox-gbp-account';
    const eurAccountId = 'sandbox-eur-account';

    const balances = await getLiveBalances(gbpAccountId, eurAccountId);

    return NextResponse.json({
      gbp:       balances.gbp,
      eur:       balances.eur,
      gbpDisplay: `£${(balances.gbp / 100).toFixed(2)}`,
      eurDisplay: `€${(balances.eur / 100).toFixed(2)}`,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[wallet/balance]', err);
    return NextResponse.json({ error: 'Could not fetch balance' }, { status: 500 });
  }
}
