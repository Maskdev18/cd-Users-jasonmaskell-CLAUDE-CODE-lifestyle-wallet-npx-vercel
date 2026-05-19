/**
 * lifestyle.money Wallet — Loyalty Engine
 * Handles points earning, tier calculation, redemption
 *
 * Rate:    100 points = £0.50  (0.5p per point)
 * Minimum: 200 points per redemption (= £1.00 gross)
 * Fee:     5% of points redeemed taken by Lifestyle Money
 *          Customer receives 95% of redeemed value credited to wallet
 */

import { LOYALTY_TIERS } from '@/types/wallet';
import type { LoyaltyTier, LoyaltyTierConfig, Currency } from '@/types/wallet';

// Points earned per 1 major unit (£1 / €1) — overridden per tier
const BASE_POINTS_PER_GBP = parseInt(process.env.LOYALTY_POINTS_PER_GBP || '10');
const BASE_POINTS_PER_EUR = parseInt(process.env.LOYALTY_POINTS_PER_EUR || '10');

// ─── Redemption constants ─────────────────────────────────────────────────────

/** 100 points = £0.50  →  200 points = £1.00  →  1 point = £0.005 */
export const POINTS_TO_GBP_RATE = 200;          // points per £1

/** Minimum number of points per redemption */
export const MIN_REDEMPTION_POINTS = 200;       // 200 pts = £1.00 gross

/** Lifestyle Money platform fee on redemptions (5%) */
export const REDEMPTION_FEE_RATE = 0.05;

// ─── FX rates (used for multi-currency redemption display) ───────────────────
// Updated via /api/wallet/exchange in production; hardcoded fallbacks here.
export const LOYALTY_FX: Record<string, Record<string, number>> = {
  GBP: { EUR: 1.17, USD: 1.27 },
  EUR: { GBP: 0.855, USD: 1.085 },
  USD: { GBP: 0.787, EUR: 0.922 },
};

/** Convert points to GBP value (gross, before fee) */
export function pointsToGbp(points: number): number {
  return points / POINTS_TO_GBP_RATE;
}

/** Convert GBP to points */
export function gbpToPoints(gbp: number): number {
  return Math.floor(gbp * POINTS_TO_GBP_RATE);
}

/**
 * Convert points value to any supported currency.
 * Accepts an optional live rates table (from fetchLiveFX); falls back to LOYALTY_FX.
 * Returns the major-unit value (e.g. 1.05 for £1.05).
 */
export function pointsToCurrency(
  points: number,
  currency: string,
  rates?: Record<string, Record<string, number>>,
): number {
  const gbp = pointsToGbp(points);
  if (currency === 'GBP') return gbp;
  const fxTable = rates ?? LOYALTY_FX;
  const rate = fxTable.GBP?.[currency];
  return rate ? gbp * rate : gbp;
}

/** Currency symbol map */
export const CURRENCY_SYM: Record<string, string> = { GBP: '£', EUR: '€', USD: '$' };

// ─── EUR to GBP normalisation (for points earning) ───────────────────────────
const EUR_TO_GBP_RATE = 0.855;

// ─── Points calculation ───────────────────────────────────────────────────────

/**
 * Calculate loyalty points earned for a transaction.
 */
export function calculatePointsEarned(
  amountMinorUnits: number,
  currency: Currency,
  currentTier: LoyaltyTier
): number {
  const tierConfig = getTierConfig(currentTier);
  const pointsPerUnit = tierConfig.pointsPerGbp;

  // Convert to major units
  const majorUnits = amountMinorUnits / 100;

  // Normalise non-GBP to GBP for consistent points earning
  let gbpEquivalent = majorUnits;
  if (currency === 'EUR') {
    gbpEquivalent = majorUnits * EUR_TO_GBP_RATE;
  } else if (currency !== 'GBP') {
    // USD / other — use LOYALTY_FX if available
    const rate = LOYALTY_FX[currency]?.GBP ?? 0.787;
    gbpEquivalent = majorUnits * rate;
  }

  return Math.floor(gbpEquivalent * pointsPerUnit);
}

// ─── Tier management ──────────────────────────────────────────────────────────

export function getTierConfig(tier: LoyaltyTier): LoyaltyTierConfig {
  return LOYALTY_TIERS.find((t) => t.tier === tier) ?? LOYALTY_TIERS[0];
}

/**
 * Calculate which tier a user should be on based on lifetime points
 */
export function calculateTier(lifetimePoints: number): LoyaltyTier {
  for (let i = LOYALTY_TIERS.length - 1; i >= 0; i--) {
    if (lifetimePoints >= LOYALTY_TIERS[i].minPoints) {
      return LOYALTY_TIERS[i].tier;
    }
  }
  return 'bronze';
}

/**
 * Returns how many points until next tier (null if already platinum)
 */
export function pointsToNextTier(lifetimePoints: number): number | null {
  const currentTier = calculateTier(lifetimePoints);
  const currentConfig = getTierConfig(currentTier);

  if (currentConfig.maxPoints === null) return null; // Already platinum

  return currentConfig.maxPoints + 1 - lifetimePoints;
}

/**
 * Returns progress percentage within current tier (0-100)
 */
export function tierProgressPercent(lifetimePoints: number): number {
  const currentTier = calculateTier(lifetimePoints);
  const config = getTierConfig(currentTier);

  if (config.maxPoints === null) return 100;

  const range = config.maxPoints - config.minPoints;
  const progress = lifetimePoints - config.minPoints;
  return Math.min(100, Math.floor((progress / range) * 100));
}

// ─── Points transaction ───────────────────────────────────────────────────────

export interface PointsUpdate {
  newPoints: number;
  newLifetimePoints: number;
  newTier: LoyaltyTier;
  tierChanged: boolean;
  pointsEarned: number;
}

/**
 * Apply earned points and recalculate tier
 */
export function applyEarnedPoints(
  currentPoints: number,
  currentLifetimePoints: number,
  currentTier: LoyaltyTier,
  pointsToAdd: number
): PointsUpdate {
  const newPoints = currentPoints + pointsToAdd;
  const newLifetimePoints = currentLifetimePoints + pointsToAdd;
  const newTier = calculateTier(newLifetimePoints);

  return {
    newPoints,
    newLifetimePoints,
    newTier,
    tierChanged: newTier !== currentTier,
    pointsEarned: pointsToAdd,
  };
}

export interface RedemptionResult {
  success: boolean;
  error?: string;
  /** Points deducted from balance */
  pointsRedeemed: number;
  /** Platform fee in points (5% of pointsRedeemed, rounded up) */
  feePoints: number;
  /** Net points credited as wallet value (pointsRedeemed - feePoints) */
  netPoints: number;
  /** GBP value credited to wallet (net, after fee) */
  gbpValue: number;
  /** Value in requested currency after FX conversion */
  currencyValue: number;
  currency: string;
  /** Updated points balance */
  newPoints: number;
}

/**
 * Validate and calculate a points redemption.
 * Deducts from current balance (not lifetime — lifetime is preserved for tier calculation).
 * Lifestyle Money retains 5% of redeemed points as platform fee.
 * The remaining 95% is converted to wallet credit at the current FX rate.
 */
export function redeemPoints(
  currentPoints: number,
  pointsToRedeem: number,
  currency = 'GBP',
  rates?: Record<string, Record<string, number>>,
): RedemptionResult {
  const fail = (error: string): RedemptionResult => ({
    success: false, error,
    pointsRedeemed: 0, feePoints: 0, netPoints: 0,
    gbpValue: 0, currencyValue: 0, currency,
    newPoints: currentPoints,
  });

  if (!Number.isInteger(pointsToRedeem) || pointsToRedeem <= 0) {
    return fail('Points to redeem must be a positive whole number.');
  }
  if (pointsToRedeem < MIN_REDEMPTION_POINTS) {
    const minGbp = pointsToGbp(MIN_REDEMPTION_POINTS).toFixed(2);
    return fail(`Minimum redemption is ${MIN_REDEMPTION_POINTS} points (${CURRENCY_SYM.GBP}${minGbp}).`);
  }
  if (pointsToRedeem > currentPoints) {
    return fail(`Insufficient points. You have ${currentPoints.toLocaleString()} but tried to redeem ${pointsToRedeem.toLocaleString()}.`);
  }

  // Fee: 5% rounded up (so Lifestyle Money always earns at least 1 point per redemption)
  const feePoints  = Math.ceil(pointsToRedeem * REDEMPTION_FEE_RATE);
  const netPoints  = pointsToRedeem - feePoints;
  const gbpValue   = pointsToGbp(netPoints);
  const currencyValue = pointsToCurrency(netPoints, currency, rates);

  return {
    success: true,
    pointsRedeemed: pointsToRedeem,
    feePoints,
    netPoints,
    gbpValue,
    currencyValue,
    currency,
    newPoints: currentPoints - pointsToRedeem,
  };
}

// ─── Formatters ───────────────────────────────────────────────────────────────

export function formatPoints(points: number): string {
  return new Intl.NumberFormat('en-GB').format(points);
}

export function formatTierLabel(tier: LoyaltyTier): string {
  return getTierConfig(tier).label;
}

export function getTierColour(tier: LoyaltyTier): string {
  return getTierConfig(tier).colour;
}
