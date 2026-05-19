/**
 * GET /api/wallet/loyalty
 * Returns the current user's loyalty status, redemption terms and
 * points value expressed in all supported currencies.
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import {
  POINTS_TO_GBP_RATE,
  MIN_REDEMPTION_POINTS,
  REDEMPTION_FEE_RATE,
  pointsToGbp,
  pointsToCurrency,
  calculateTier,
  getTierConfig,
  pointsToNextTier,
  tierProgressPercent,
  LOYALTY_FX,
  CURRENCY_SYM,
} from '@/lib/loyalty';
import { getWalletUserById } from '@/lib/db/file-adapter';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    // Load from DB (falls back to mock for sandbox)
    const dbUser = await getWalletUserById(walletId);
    const points         = dbUser?.loyaltyPoints         ?? 3500;
    const lifetimePoints = dbUser?.loyaltyPointsLifetime ?? 3500;

    const tier       = calculateTier(lifetimePoints);
    const tierConfig = getTierConfig(tier);
    const toNext     = pointsToNextTier(lifetimePoints);
    const progress   = tierProgressPercent(lifetimePoints);

    // Points value in each supported currency
    const currencies = ['GBP', 'EUR', 'USD'];
    const pointsValue: Record<string, string> = {};
    for (const c of currencies) {
      const val = pointsToCurrency(points, c);
      pointsValue[c] = `${CURRENCY_SYM[c] ?? c}${val.toFixed(2)}`;
    }

    // Minimum redemption value in each currency
    const minRedemptionValue: Record<string, string> = {};
    for (const c of currencies) {
      const val = pointsToCurrency(MIN_REDEMPTION_POINTS, c);
      minRedemptionValue[c] = `${CURRENCY_SYM[c] ?? c}${val.toFixed(2)}`;
    }

    return NextResponse.json({
      points,
      lifetimePoints,
      tier,
      tierLabel:          tierConfig.label,
      tierColour:         tierConfig.colour,
      tierProgress:       progress,
      pointsToNextTier:   toNext,
      // Redemption terms
      pointsRate:         `100 points = ${CURRENCY_SYM.GBP}0.50`,
      pointsPerGbp:       POINTS_TO_GBP_RATE,
      minimumRedemption:  MIN_REDEMPTION_POINTS,
      feeRate:            REDEMPTION_FEE_RATE,
      feePercent:         `${(REDEMPTION_FEE_RATE * 100).toFixed(0)}%`,
      // Value display
      pointsValue,
      minRedemptionValue,
      fx: LOYALTY_FX,
    });
  } catch {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
}
