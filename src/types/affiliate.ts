// ─── lifestyle.money — Affiliate System Types ────────────────────────────────
// Personal wallet referrals use plain 8-char codes (e.g. "A1B2C3D4").
// Business referrals use BIZ- prefixed codes (e.g. "BIZ-A1B2C3D4").

/**
 * One record per wallet user. Created automatically on signup.
 * Tracks the user's unique referral code, earnings, and referral count.
 */
export interface AffiliateProfile {
  walletUserId: string;
  affiliateCode: string;          // 8-char uppercase alphanumeric, e.g. "A1B2C3D4"
  affiliateLink: string;          // Full URL: https://lifestyle.money/register?ref=A1B2C3D4
  createdAt: string;              // ISO datetime
  totalReferrals: number;         // Count of users who signed up via this code
  totalEarnedMinorUnits: number;  // Lifetime commissions in GBP pence
  pendingMinorUnits: number;      // Credited but not yet paid out
  paidMinorUnits: number;         // Already paid out to the affiliate's wallet
}

/**
 * Created when a new user signs up using an affiliate code.
 * Ties the referred user to the affiliate for lifetime commission tracking.
 */
export interface AffiliateReferral {
  id: string;
  affiliateWalletUserId: string;  // Who referred
  referredWalletUserId: string;   // Who signed up
  referredEmail: string;
  referredAt: string;             // ISO datetime of signup
  isActive: boolean;              // false if referred account is closed/suspended
}

/**
 * Created each time a referred user pays a fee.
 * Commission = 5% of the fee paid.
 */
export interface AffiliateCommission {
  id: string;
  affiliateWalletUserId: string;
  referredWalletUserId: string;
  transactionId: string;          // Transfer/transaction that generated the fee
  currency: string;               // Currency of the original transaction
  transactionAmountMinorUnits: number;
  feeMinorUnits: number;          // Fee paid by referred user (GBP pence equiv)
  commissionMinorUnits: number;   // 5% of feeMinorUnits
  status: 'pending' | 'credited' | 'paid';
  createdAt: string;
}

// ─── Business Affiliate Types ─────────────────────────────────────────────────

/** One record per business account. Created automatically on business registration. */
export interface BusinessAffiliateProfile {
  businessId: string;
  businessName: string;
  affiliateCode: string;          // Format: "BIZ-A1B2C3D4"
  affiliateLink: string;          // Full URL: https://lifestyle.money/business/login?ref=BIZ-A1B2C3D4
  createdAt: string;
  totalReferrals: number;
  totalEarnedMinorUnits: number;
  pendingMinorUnits: number;
  paidMinorUnits: number;
}

/** Created when a new business registers using a business referral code. */
export interface BusinessReferral {
  id: string;
  affiliateBusinessId: string;    // Who referred
  referredBusinessId: string;     // The new business account ID
  referredBusinessName: string;
  referredEmail: string;
  referredAt: string;
  isActive: boolean;
}

/** Created each time a referred business pays a platform fee. */
export interface BusinessCommission {
  id: string;
  affiliateBusinessId: string;
  referredBusinessId: string;
  transactionId: string;
  currency: string;
  transactionAmountMinorUnits: number;
  feeMinorUnits: number;
  commissionMinorUnits: number;
  status: 'pending' | 'credited' | 'paid';
  createdAt: string;
}
