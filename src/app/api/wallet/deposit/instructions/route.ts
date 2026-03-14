/**
 * GET /api/wallet/deposit/instructions?currency=GBP|EUR
 * Returns Greengage bank details for the user to send money to
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getDepositInstructions } from '@/lib/greengage';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);

    const { searchParams } = new URL(req.url);
    const currency = (searchParams.get('currency') ?? 'GBP') as 'GBP' | 'EUR';

    const instructions = getDepositInstructions(
      payload.walletId as string,
      currency
    );

    return NextResponse.json({ instructions });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
