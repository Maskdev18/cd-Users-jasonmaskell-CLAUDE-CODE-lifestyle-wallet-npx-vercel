/**
 * GET  /api/wallet/open-banking/connections — list connections
 * DELETE /api/wallet/open-banking/connections — remove a connection
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getWalletUserById, saveWalletUser } from '@/lib/db/file-adapter';
import { getConnections, removeConnection } from '@/lib/salt-edge';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

async function getWalletId(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get('wallet_session')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload.walletId as string;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const walletId = await getWalletId(req);
    if (!walletId) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const dbUser = await getWalletUserById(walletId);
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    if (!dbUser.saltEdgeCustomerId) {
      return NextResponse.json({ connections: [] });
    }

    const connections = await getConnections(dbUser.saltEdgeCustomerId);
    return NextResponse.json({ connections });
  } catch (err) {
    console.error('[open-banking/connections GET]', err);
    return NextResponse.json({ error: 'Could not fetch connections' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const walletId = await getWalletId(req);
    if (!walletId) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await req.json() as { connectionId?: string };
    const { connectionId } = body;
    if (!connectionId) return NextResponse.json({ error: 'connectionId required' }, { status: 400 });

    const dbUser = await getWalletUserById(walletId);
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await removeConnection(connectionId);

    // Remove from local connectedBanks array
    const updatedBanks = (dbUser.connectedBanks ?? []).filter(
      (b) => b.connectionId !== connectionId,
    );
    await saveWalletUser({ ...dbUser, connectedBanks: updatedBanks });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[open-banking/connections DELETE]', err);
    return NextResponse.json({ error: 'Could not remove connection' }, { status: 500 });
  }
}
