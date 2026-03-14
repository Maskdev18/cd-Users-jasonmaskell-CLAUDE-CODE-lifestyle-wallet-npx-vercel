/**
 * POST /api/crypto/connect-wallet
 * Links an Ethereum address to the user's wallet — syncs to HubSpot
 */
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { isValidEthAddress } from '@/lib/coinbase';
import { syncCryptoWalletConnection } from '@/lib/hubspot';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const { ethAddress } = await req.json();

    if (!isValidEthAddress(ethAddress)) {
      return NextResponse.json({ error: 'Invalid Ethereum address' }, { status: 400 });
    }

    // Sync to HubSpot (sandbox uses first contact)
    const hubspotContactId = '3851';
    await syncCryptoWalletConnection(hubspotContactId, ethAddress);

    return NextResponse.json({ success: true, ethAddress });
  } catch (err) {
    console.error('[crypto/connect-wallet]', err);
    return NextResponse.json({ error: 'Connection failed' }, { status: 500 });
  }
}
