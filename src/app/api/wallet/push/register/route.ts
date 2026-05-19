/**
 * POST /api/wallet/push/register
 * Registers or updates the FCM device token for the authenticated wallet user.
 *
 * Requires wallet JWT auth (wallet_session cookie).
 * Body: { fcmToken: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getWalletUserById, saveWalletUser } from '@/lib/db/file-adapter';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const body = await req.json();
    const { fcmToken } = body as { fcmToken?: string };

    if (!fcmToken || typeof fcmToken !== 'string') {
      return NextResponse.json({ error: 'fcmToken (string) is required' }, { status: 400 });
    }

    const dbUser = await getWalletUserById(walletId);
    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    dbUser.fcmToken = fcmToken;
    await saveWalletUser(dbUser);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[push/register]', err);
    return NextResponse.json({ error: 'Failed to register push token' }, { status: 500 });
  }
}
