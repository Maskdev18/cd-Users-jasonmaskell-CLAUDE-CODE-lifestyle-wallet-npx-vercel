/**
 * GET /api/affiliate/commissions
 * Returns the commission history for the authenticated affiliate.
 * Supports optional ?limit= query param (default 50).
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getAffiliateCommissions } from '@/lib/affiliate-db';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const limitParam = req.nextUrl.searchParams.get('limit');
    const limit = limitParam ? Math.min(parseInt(limitParam, 10), 500) : 50;

    const all = await getAffiliateCommissions(walletId);
    const commissions = all.slice(0, limit);

    const totalEarned = all.reduce((sum, c) => sum + c.commissionMinorUnits, 0);
    const pendingTotal = all
      .filter((c) => c.status === 'credited')
      .reduce((sum, c) => sum + c.commissionMinorUnits, 0);

    return NextResponse.json({
      success: true,
      commissions,
      total: all.length,
      totalEarnedMinorUnits: totalEarned,
      pendingMinorUnits: pendingTotal,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch commissions' }, { status: 500 });
  }
}
