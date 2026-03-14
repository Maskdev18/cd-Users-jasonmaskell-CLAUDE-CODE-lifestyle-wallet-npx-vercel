/**
 * POST /api/wallet/exchange
 * GBP ↔ EUR currency exchange via Integrated Finance
 *
 * Flow:
 * 1. GET /api/wallet/exchange/quote — get live rate + fee
 * 2. POST /api/wallet/exchange      — execute the exchange
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getExchangeQuote, executeExchange, formatIFAmount } from '@/lib/integrated-finance';
import type { IFCurrency } from '@/lib/integrated-finance';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// ── GET /api/wallet/exchange?sell=GBP&buy=EUR&amount=10000 ────────────────────
export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const { searchParams } = new URL(req.url);
    const sell       = (searchParams.get('sell') ?? 'GBP') as IFCurrency;
    const buy        = (searchParams.get('buy')  ?? 'EUR') as IFCurrency;
    const amount     = parseInt(searchParams.get('amount') ?? '0');
    const sellAccId  = searchParams.get('sellAccountId') ?? 'sandbox-gbp-acc';
    const buyAccId   = searchParams.get('buyAccountId')  ?? 'sandbox-eur-acc';

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }

    const quote = await getExchangeQuote({
      sellAccountId: sellAccId,
      buyAccountId:  buyAccId,
      sellCurrency:  sell,
      buyCurrency:   buy,
      sellAmount:    amount,
    });

    return NextResponse.json({
      quote: {
        ...quote,
        sellDisplay: formatIFAmount(quote.sellAmount, quote.sellCurrency),
        buyDisplay:  formatIFAmount(quote.buyAmount,  quote.buyCurrency),
        feeDisplay:  formatIFAmount(quote.fee,        quote.sellCurrency),
        rateDisplay: `1 ${sell} = ${quote.rate.toFixed(4)} ${buy}`,
      },
    });
  } catch (err) {
    console.error('[wallet/exchange GET]', err);
    return NextResponse.json({ error: 'Quote failed' }, { status: 500 });
  }
}

// ── POST /api/wallet/exchange — execute with quoteId ─────────────────────────
export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    await jwtVerify(token, JWT_SECRET);

    const { quoteId } = await req.json();
    if (!quoteId) {
      return NextResponse.json({ error: 'quoteId required — call GET first to get a quote' }, { status: 400 });
    }

    const result = await executeExchange(quoteId);

    return NextResponse.json({
      success:    true,
      exchangeId: result.id,
      status:     result.status,
      rate:       result.rate,
    });
  } catch (err) {
    console.error('[wallet/exchange POST]', err);
    return NextResponse.json({ error: 'Exchange failed' }, { status: 500 });
  }
}
