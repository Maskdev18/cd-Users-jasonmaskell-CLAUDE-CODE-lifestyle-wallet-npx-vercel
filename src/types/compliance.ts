export interface WhitelistedPayee {
  id: string;
  businessId: string;
  name: string;
  paymentType: 'faster_payments' | 'sepa' | 'wallet_transfer';
  // Faster Payments
  accountNumber?: string;
  sortCode?: string;
  // SEPA
  iban?: string;
  // Wallet transfer
  walletId?: string;
  note?: string;
  addedByWalletUserId: string;
  createdAt: string;
}
