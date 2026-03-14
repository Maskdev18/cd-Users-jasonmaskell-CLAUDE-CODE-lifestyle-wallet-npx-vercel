/**
 * GET /api/crypto/prices
 */
import { NextResponse } from 'next/server';
import { getAllCryptoPrices } from '@/lib/coinbase';

export async function GET() {
  try {
    const prices = await getAllCryptoPrices();
    return NextResponse.json({ prices });
  } catch (err) {
    console.error('[crypto/prices]', err);
    return NextResponse.json({ error: 'Failed to fetch prices' }, { status: 500 });
  }
}
