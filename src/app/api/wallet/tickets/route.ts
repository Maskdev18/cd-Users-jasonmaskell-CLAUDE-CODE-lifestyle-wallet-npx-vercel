import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getTicketsByUser } from '@/lib/ticket-db';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletUserId = payload.walletId as string;

    const tickets = await getTicketsByUser(walletUserId);
    return NextResponse.json({ tickets });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
