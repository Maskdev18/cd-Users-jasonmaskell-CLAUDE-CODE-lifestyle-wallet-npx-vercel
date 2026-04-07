import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import {
  getNotificationsByWalletUser,
  markNotificationsRead,
} from '@/lib/business-db';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'lifestyle-wallet-jwt-secret-change-in-production',
);

async function getWalletSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get('wallet_session')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as { walletId: string };
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getWalletSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const notifications = (await getNotificationsByWalletUser(session.walletId)).slice(0, 50);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const session = await getWalletSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const ids: string[] = body.ids || [];

  if (ids.length) {
    await markNotificationsRead(session.walletId, ids);
  }

  return NextResponse.json({ success: true });
}
