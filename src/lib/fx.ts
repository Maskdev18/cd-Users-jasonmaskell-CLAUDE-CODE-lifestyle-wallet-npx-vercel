/**
 * Live FX Rate Engine
 * Primary: Open Exchange Rates (https://openexchangerates.org) — free tier gives hourly USD-base rates
 * Fallback: Static rates (used in sandbox / if API key not set)
 *
 * Env vars required (add to .env.local and Vercel):
 *   OPEN_EXCHANGE_RATES_APP_ID — from openexchangerates.org (free account)
 *
 * All rates stored as: how many units of target currency per 1 GBP
 * e.g. GBP_TO_EUR = 1.17 means £1 = €1.17
 */

const APP_ID = process.env.OPEN_EXCHANGE_RATES_APP_ID;

/** Static fallback rates — same values used historically in the codebase */
export const FALLBACK_FX: Record<string, Record<string, number>> = {
  GBP: { EUR: 1.17, USD: 1.27 },
  EUR: { GBP: 0.855, USD: 1.085 },
  USD: { GBP: 0.787, EUR: 0.922 },
};

/**
 * Fetch live FX rates from Open Exchange Rates (USD base).
 * Converts USD-base rates to GBP-base for a consistent nested structure.
 * Returns FALLBACK_FX if APP_ID is not set or the fetch fails.
 *
 * Uses Next.js { next: { revalidate: 3600 } } so responses are cached at the
 * edge for 1 hour — the free tier limit is hourly anyway.
 */
export async function fetchLiveFX(): Promise<Record<string, Record<string, number>>> {
  if (!APP_ID) {
    return FALLBACK_FX;
  }

  try {
    const res = await fetch(
      `https://openexchangerates.org/api/latest.json?app_id=${APP_ID}&base=USD&symbols=GBP,EUR,USD`,
      { next: { revalidate: 3600 } },
    );

    if (!res.ok) {
      console.warn(`[fx] Open Exchange Rates responded ${res.status} — using fallback`);
      return FALLBACK_FX;
    }

    const data = await res.json();
    const rates: Record<string, number> = data.rates ?? {};

    const usdToGbp = rates['GBP'];
    const usdToEur = rates['EUR'];

    if (!usdToGbp || !usdToEur) {
      console.warn('[fx] Unexpected rate payload — using fallback');
      return FALLBACK_FX;
    }

    // Convert USD-base → GBP-base
    // e.g. GBP→EUR = (USD→EUR) / (USD→GBP)
    const gbpToEur = usdToEur / usdToGbp;
    const gbpToUsd = 1 / usdToGbp;
    const eurToGbp = usdToGbp / usdToEur;
    const eurToUsd = 1 / usdToEur;
    const usdToGbpRate = usdToGbp;
    const usdToEurRate = usdToEur;

    return {
      GBP: { EUR: gbpToEur, USD: gbpToUsd },
      EUR: { GBP: eurToGbp, USD: eurToUsd },
      USD: { GBP: usdToGbpRate, EUR: usdToEurRate },
    };
  } catch (err) {
    console.warn('[fx] fetchLiveFX error — using fallback:', err);
    return FALLBACK_FX;
  }
}

/**
 * Get a single conversion rate (e.g. "GBP" → "EUR").
 * Uses live rates if APP_ID is set, otherwise FALLBACK_FX.
 */
export async function getRate(from: string, to: string): Promise<number> {
  if (from === to) return 1;
  const rates = await fetchLiveFX();
  return rates[from]?.[to] ?? FALLBACK_FX[from]?.[to] ?? 1;
}

/**
 * Convert an amount in minor units from one currency to another.
 * @param amountMinorUnits  e.g. 1000 = £10.00
 * @param from              source currency code e.g. "GBP"
 * @param to                target currency code e.g. "EUR"
 * @param rates             rate table from fetchLiveFX() or FALLBACK_FX
 * @returns                 amount in minor units of target currency
 */
export function convertAmount(
  amountMinorUnits: number,
  from: string,
  to: string,
  rates: Record<string, Record<string, number>>,
): number {
  if (from === to) return amountMinorUnits;
  const rate = rates[from]?.[to] ?? FALLBACK_FX[from]?.[to] ?? 1;
  return Math.round(amountMinorUnits * rate);
}
