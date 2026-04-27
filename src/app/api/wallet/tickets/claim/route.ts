import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getTicketByToken, claimTicket } from '@/lib/ticket-db';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  if (!token) return NextResponse.json({ error: 'Token required' }, { status: 400 });

  const ticket = await getTicketByToken(token);
  if (!ticket) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });

  const { claimToken: _ct, ...safe } = ticket;
  return NextResponse.json({ ticket: safe });
}

export async function POST(req: NextRequest) {
  try {
    const sessionToken = req.cookies.get('wallet_session')?.value;
    if (!sessionToken) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(sessionToken, JWT_SECRET);
    const walletUserId = payload.walletId as string;

    const { token } = await req.json();
    if (!token) return NextResponse.json({ error: 'Claim token required' }, { status: 400 });

    const ticket = await claimTicket(token, walletUserId);
    if (!ticket) return NextResponse.json({ error: 'Ticket already claimed or not found' }, { status: 409 });

    const { claimToken: _ct, ...safe } = ticket;
    return NextResponse.json({ ticket: safe });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
