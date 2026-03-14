/**
 * lifestyle.money Wallet — Loyalty Engine
 * Handles points earning, tier calculation, redemption
 */

import { LOYALTY_TIERS } from '@/types/wallet';
import type { LoyaltyTier, LoyaltyTierConfig, Currency } from '@/types/wallet';

// Points earned per 1 major unit (£1 / €1) — overridden per tier
const BASE_POINTS_PER_GBP = parseInt(process.env.LOYALTY_POINTS_PER_GBP || '10');
const BASE_POINTS_PER_EUR = parseInt(process.env.LOYALTY_POINTS_PER_EUR || '10');

// EUR to GBP normalisation rate (update via FX service in production)
const EUR_TO_GBP_RATE = 0.86;

// ─── Points calculation ───────────────────────────────────────────────────────

/**
 * Calculate loyalty points earned for a transaction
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

  // Normalise EUR to GBP for consistent points
  const gbpEquivalent =
    currency === 'EUR' ? majorUnits * EUR_TO_GBP_RATE : majorUnits;

  return Math.floor(gbpEquivalent * pointsPerUnit);
}

/**
 * Calculate how many points are needed to redeem £1 of value
 */
export const POINTS_TO_GBP_RATE = 100; // 100 points = £1

export function pointsToGbp(points: number): number {
  return points / POINTS_TO_GBP_RATE;
}

export function gbpToPoints(gbp: number): number {
  return Math.floor(gbp * POINTS_TO_GBP_RATE);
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

/**
 * Redeem points — deducts from current balance (not lifetime)
 */
export function redeemPoints(
  currentPoints: number,
  pointsToRedeem: number
): { success: boolean; newPoints: number; gbpValue: number; error?: string } {
  if (pointsToRedeem > currentPoints) {
    return {
      success: false,
      newPoints: currentPoints,
      gbpValue: 0,
      error: `Insufficient points. You have ${currentPoints} but need ${pointsToRedeem}.`,
    };
  }

  const minRedemption = 500; // 500 points minimum = £5
  if (pointsToRedeem < minRedemption) {
    return {
      success: false,
      newPoints: currentPoints,
      gbpValue: 0,
      error: `Minimum redemption is ${minRedemption} points (£${pointsToGbp(minRedemption).toFixed(2)}).`,
    };
  }

  return {
    success: true,
    newPoints: currentPoints - pointsToRedeem,
    gbpValue: pointsToGbp(pointsToRedeem),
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
