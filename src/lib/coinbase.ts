/**
 * lifestyle.money Wallet — Coinbase Advanced Trade API Integration
 *
 * Using Coinbase Advanced Trade API (formerly Coinbase Pro)
 * Docs: https://docs.cdp.coinbase.com/advanced-trade/docs/welcome
 *
 * For the wallet we use:
 * - Coinbase Advanced Trade API: price feeds, BTC/ETH/USDC quotes
 * - Ethereum (mainnet / Sepolia testnet): on-chain ticket NFTs
 *
 * Install: npm install @coinbase/advanced-sdk
 */

const COINBASE_API_KEY = process.env.COINBASE_API_KEY;
const COINBASE_API_SECRET = process.env.COINBASE_API_SECRET;
const COINBASE_BASE_URL = 'https://api.coinbase.com/api/v3/brokerage';

// ─── Supported crypto assets ──────────────────────────────────────────────────

export type CryptoAsset = 'BTC' | 'ETH' | 'USDC' | 'USDT';

export interface CryptoQuote {
  asset: CryptoAsset;
  priceGbp: number;
  priceEur: number;
  change24h: number;
  updatedAt: string;
}

// ─── Price feed ───────────────────────────────────────────────────────────────

/**
 * Get live crypto price from Coinbase Advanced Trade
 */
export async function getCryptoPrice(asset: CryptoAsset): Promise<CryptoQuote> {
  if (!COINBASE_API_KEY) {
    // Sandbox mock prices
    const mockPrices: Record<CryptoAsset, number> = {
      BTC: 65000,
      ETH: 3200,
      USDC: 0.79,
      USDT: 0.79,
    };
    return {
      asset,
      priceGbp: mockPrices[asset],
      priceEur: mockPrices[asset] * 1.16,
      change24h: Math.random() * 6 - 3,     // ±3% mock
      updatedAt: new Date().toISOString(),
    };
  }

  // Production: Coinbase Advanced Trade best bid/ask
  const res = await fetch(`${COINBASE_BASE_URL}/best_bid_ask?product_ids=${asset}-GBP`, {
    headers: {
      'CB-ACCESS-KEY': COINBASE_API_KEY,
      // Note: Advanced Trade uses JWT auth in production
      // See: https://docs.cdp.coinbase.com/advanced-trade/docs/rest-api-auth
    },
  });

  if (!res.ok) throw new Error(`Coinbase API error: ${res.status}`);
  const data = await res.json();

  const gbpPrice = parseFloat(data.pricebooks?.[0]?.asks?.[0]?.price ?? '0');

  return {
    asset,
    priceGbp: gbpPrice,
    priceEur: gbpPrice * 1.16,
    change24h: 0,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Get prices for all tracked assets
 */
export async function getAllCryptoPrices(): Promise<CryptoQuote[]> {
  const assets: CryptoAsset[] = ['BTC', 'ETH', 'USDC', 'USDT'];
  return Promise.all(assets.map(getCryptoPrice));
}

// ─── Buy quote (on-ramp) ──────────────────────────────────────────────────────

export interface BuyQuote {
  asset: CryptoAsset;
  fiatAmount: number;
  fiatCurrency: 'GBP' | 'EUR';
  cryptoAmount: number;
  fee: number;
  total: number;
  expiresAt: string;
}

/**
 * Get a buy quote — how much crypto you get for a fiat amount
 */
export async function getCryptoBuyQuote(
  asset: CryptoAsset,
  fiatAmount: number,
  fiatCurrency: 'GBP' | 'EUR'
): Promise<BuyQuote> {
  const price = await getCryptoPrice(asset);
  const priceInCurrency = fiatCurrency === 'GBP' ? price.priceGbp : price.priceEur;

  const feeRate = 0.015;             // 1.5% fee
  const fee = fiatAmount * feeRate;
  const netAmount = fiatAmount - fee;
  const cryptoAmount = netAmount / priceInCurrency;

  return {
    asset,
    fiatAmount,
    fiatCurrency,
    cryptoAmount: parseFloat(cryptoAmount.toFixed(8)),
    fee: parseFloat(fee.toFixed(2)),
    total: fiatAmount,
    expiresAt: new Date(Date.now() + 30 * 1000).toISOString(), // 30-second quote
  };
}

// ─── Wallet connection ────────────────────────────────────────────────────────

/**
 * Validate an Ethereum wallet address format
 */
export function isValidEthAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Shorten an Ethereum address for display
 */
export function shortAddress(address: string): string {
  if (!address || address.length < 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
