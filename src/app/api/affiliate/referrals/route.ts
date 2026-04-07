/**
 * GET /api/affiliate/referrals
 * Returns the list of users who signed up via the authenticated user's affiliate code.
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getAffiliateReferrals } from '@/lib/affiliate-db';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const referrals = await getAffiliateReferrals(walletId);

    return NextResponse.json({ success: true, referrals, total: referrals.length });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch referrals' }, { status: 500 });
  }
}
