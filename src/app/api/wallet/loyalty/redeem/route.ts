/**
 * POST /api/wallet/loyalty/redeem
 *
 * Redeems loyalty points for wallet credit.
 *
 * Rules:
 *  - Minimum 200 points per redemption
 *  - 5% of redeemed points taken as Lifestyle Money platform fee (rounded up)
 *  - Net 95% converted to wallet balance at built-in FX rate
 *  - Lifetime points are NOT reduced (tier protection)
 *  - Creates a loyalty_redemption transaction record
 *
 * Body: { pointsToRedeem: number, currency: "GBP" | "EUR" | "USD" }
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { v4 as uuidv4 } from 'uuid';
import {
  redeemPoints,
  MIN_REDEMPTION_POINTS,
  REDEMPTION_FEE_RATE,
  CURRENCY_SYM,
} from '@/lib/loyalty';
import { fetchLiveFX } from '@/lib/fx';
import { getWalletUserById, saveWalletUser } from '@/lib/db/file-adapter';
import { sendPointsRedemptionEmail } from '@/lib/email';
import { pushPointsEarned } from '@/lib/push';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const body = await req.json();
    const { pointsToRedeem, currency = 'GBP' } = body;

    if (!pointsToRedeem || typeof pointsToRedeem !== 'number') {
      return NextResponse.json({ error: 'pointsToRedeem (number) required' }, { status: 400 });
    }

    const supportedCurrencies = ['GBP', 'EUR', 'USD'];
    if (!supportedCurrencies.includes(currency)) {
      return NextResponse.json({ error: `currency must be one of ${supportedCurrencies.join(', ')}` }, { status: 400 });
    }

    // Fetch live FX rates (falls back to static if no API key)
    const liveRates = await fetchLiveFX();

    // Load user (with sandbox fallback)
    const dbUser = await getWalletUserById(walletId);
    const currentPoints         = dbUser?.loyaltyPoints         ?? 3500;
    const currentLifetimePoints = dbUser?.loyaltyPointsLifetime ?? 3500;
    const currentGbpBalance     = dbUser?.gbpBalance            ?? 15000;
    const currentEurBalance     = dbUser?.eurBalance            ?? 8500;

    // Validate & calculate redemption
    const result = redeemPoints(currentPoints, pointsToRedeem, currency, liveRates);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Convert currencyValue to minor units for balance update
    const creditMinorUnits = Math.round(result.currencyValue * 100);

    // Update wallet balances and points
    const updatedUser = dbUser
      ? {
          ...dbUser,
          loyaltyPoints: result.newPoints,
          // Lifetime points preserved — only spending balance is reduced
          loyaltyPointsLifetime: currentLifetimePoints,
          gbpBalance: currency === 'GBP' ? currentGbpBalance + creditMinorUnits : currentGbpBalance,
          eurBalance: currency === 'EUR' ? currentEurBalance + creditMinorUnits : currentEurBalance,
        }
      : null;

    if (updatedUser) {
      await saveWalletUser(updatedUser);
    }

    // Build transaction record
    const sym    = CURRENCY_SYM[currency] ?? currency;
    const txRef  = `LM-RDM-${uuidv4().slice(0, 8).toUpperCase()}`;
    const transaction = {
      id:          uuidv4(),
      walletUserId: walletId,
      reference:   txRef,
      type:        'loyalty_redemption' as const,
      status:      'completed' as const,
      currency,
      amount:      creditMinorUnits,
      description: `Points redemption — ${result.pointsRedeemed.toLocaleString()} pts → ${sym}${result.currencyValue.toFixed(2)} (${(REDEMPTION_FEE_RATE * 100).toFixed(0)}% fee applied)`,
      loyaltyPointsEarned: 0,
      loyaltyPointsRedeemed: result.pointsRedeemed,
      loyaltyFeePoints:      result.feePoints,
      createdAt:   new Date().toISOString(),
    };

    // TODO (production): persist transaction to DB and sync to HubSpot

    // Send redemption confirmation email
    if (dbUser?.email) {
      try {
        await sendPointsRedemptionEmail(dbUser.email, {
          firstName: dbUser.firstName ?? 'there',
          pointsRedeemed: result.pointsRedeemed,
          creditAmount: result.currencyValue.toFixed(2),
          currency,
          newPointsBalance: result.newPoints,
        });
      } catch (emailErr) {
        console.error('[loyalty/redeem] sendPointsRedemptionEmail failed:', emailErr);
      }
    }

    // Send push notification for points redemption
    try {
      const sym = CURRENCY_SYM[currency] ?? currency;
      await pushPointsEarned(walletId, {
        points: result.pointsRedeemed,
        description: `Redeemed for ${sym}${result.currencyValue.toFixed(2)} ${currency}`,
      });
    } catch (pushErr) {
      console.error('[loyalty/redeem] pushPointsEarned failed:', pushErr);
    }

    return NextResponse.json({
      success: true,
      transaction,
      redemption: {
        pointsRedeemed:  result.pointsRedeemed,
        feePoints:       result.feePoints,
        netPoints:       result.netPoints,
        gbpValue:        result.gbpValue,
        currencyValue:   result.currencyValue,
        currency,
        creditMinorUnits,
        newPointsBalance: result.newPoints,
      },
      message: `${result.pointsRedeemed.toLocaleString()} points redeemed. ${sym}${result.currencyValue.toFixed(2)} added to your ${currency} wallet.`,
    });

  } catch (err) {
    console.error('[loyalty/redeem]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
