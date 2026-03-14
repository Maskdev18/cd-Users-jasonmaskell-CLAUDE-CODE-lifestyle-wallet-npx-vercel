/**
 * GET /api/wallet/me
 * Returns current wallet user, pulling live data from HubSpot
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import type { WalletUser } from '@/types/wallet';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);

    // TODO: Fetch live data from your database
    // const user = await db.walletUsers.findById(payload.walletId)
    // For sandbox: return a mock user

    const mockUser: WalletUser = {
      id: payload.walletId as string,
      hubspotContactId: '3851',
      email: payload.email as string,
      firstName: payload.firstName as string,
      lastName: payload.lastName as string,
      country: 'GB',
      walletStatus: 'active',
      walletCreatedDate: new Date().toISOString(),
      kycStatus: 'verified',
      ageVerified: true,
      ageVerifiedDate: new Date().toISOString(),
      gbpBalance: 15000,             // £150.00 in pence
      eurBalance: 8500,              // €85.00 in cents
      preferredCurrency: 'GBP',
      totalDeposited: 50000,
      totalSpent: 35000,
      loyaltyPoints: 3500,
      loyaltyPointsLifetime: 3500,
      loyaltyTier: 'bronze',
      nftTicketCount: 2,
      cryptoEnabled: false,
      marketingOptIn: true,
      walletAppVersion: '0.1.0',
    };

    return NextResponse.json({ user: mockUser });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
