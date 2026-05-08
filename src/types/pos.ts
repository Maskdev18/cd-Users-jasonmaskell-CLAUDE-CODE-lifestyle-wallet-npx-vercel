export interface POSApiKey {
  id: string;
  businessId: string;
  name: string;
  keyHash: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  /** Per-terminal age gate override. null = inherit from business account setting. */
  minimumAge: number | null;
}

/** Record of every age gate check — logged for business audit purposes */
export interface AgeGateAttempt {
  id: string;
  walletUserId: string;
  businessId: string;
  terminalId: string | null;
  chargeId: string | null;
  minimumAge: number;
  outcome: 'passed' | 'failed_not_verified' | 'failed_too_young' | 'failed_dob_missing';
  customerAge: number | null;
  attemptedAt: string;
}

export interface POSCharge {
  id: string;
  businessId: string;
  businessName: string;
  customerWalletId: string;
  customerName: string;
  amount: number; // minor units (pence/cents)
  currency: 'GBP' | 'EUR';
  reference: string;
  note: string;
  status: 'pending_customer' | 'approved' | 'declined' | 'expired' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  completedAt: string | null;
}
