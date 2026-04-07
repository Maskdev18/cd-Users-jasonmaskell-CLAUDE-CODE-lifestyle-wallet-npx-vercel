// ─── lifestyle.money — Affiliate System Types ────────────────────────────────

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
