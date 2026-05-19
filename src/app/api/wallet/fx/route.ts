/**
 * GET /api/wallet/fx
 * Returns live FX rates (no auth required — rates are public data).
 * Cached at the edge for 1 hour via the fetch revalidate inside fetchLiveFX.
 */

import { NextResponse } from 'next/server';
import { fetchLiveFX, FALLBACK_FX } from '@/lib/fx';

export async function GET() {
  const rates = await fetchLiveFX();
  const isLive = rates !== FALLBACK_FX && JSON.stringify(rates) !== JSON.stringify(FALLBACK_FX);

  return NextResponse.json({
    rates,
    source: isLive ? 'live' : 'fallback',
    timestamp: new Date().toISOString(),
  });
}
