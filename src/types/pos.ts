export interface POSApiKey {
  id: string;
  businessId: string;
  name: string;
  keyHash: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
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
