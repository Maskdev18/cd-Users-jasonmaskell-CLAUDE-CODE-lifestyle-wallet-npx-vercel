/**
 * GET /api/crypto/quote?asset=ETH&amount=50&currency=GBP
 */
import { NextRequest, NextResponse } from 'next/server';
import { getCryptoBuyQuote } from '@/lib/coinbase';
import type { CryptoAsset } from '@/lib/coinbase';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const asset = (searchParams.get('asset') ?? 'ETH') as CryptoAsset;
    const amount = parseFloat(searchParams.get('amount') ?? '0');
    const currency = (searchParams.get('currency') ?? 'GBP') as 'GBP' | 'EUR';

    if (isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }

    const quote = await getCryptoBuyQuote(asset, amount, currency);
    return NextResponse.json({ quote });
  } catch (err) {
    console.error('[crypto/quote]', err);
    return NextResponse.json({ error: 'Quote failed' }, { status: 500 });
  }
}
