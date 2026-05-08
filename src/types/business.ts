export type ComplianceTier = 'sole_trader' | 'sme' | 'corporate';

export interface BusinessAccount {
  id: string;
  walletUserId: string; // The personal wallet owner who approves payments
  businessName: string;
  /** Legacy detail type — e.g. limited_company, partnership, charity */
  businessType: 'sole_trader' | 'limited_company' | 'partnership' | 'charity';
  /** Compliance tier selected at registration — drives governance rules */
  complianceTier: ComplianceTier;
  registrationNumber?: string;
  vatNumber?: string;
  /** Company number (Companies House etc.) — SME/Corporate only */
  companyNumber?: string;
  /** Tax code / UTR — SME/Corporate only */
  taxCode?: string;
  /** Registered legal address — SME/Corporate only */
  registeredAddress?: {
    line1: string;
    line2?: string;
    city: string;
    postcode: string;
    country: string;
  };
  email: string;
  passwordHash: string;
  phone: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    postcode: string;
    country: string;
  };
  status: 'pending_verification' | 'active' | 'suspended' | 'closed';
  kycStatus: 'not_started' | 'in_progress' | 'verified' | 'failed';
  ifClientId?: string;
  ifAccountIds: {
    GBP?: string;
    EUR?: string;
  };
  approvalPhoneNumber: string;
  notificationTokens: string[];
  // Governance (SME/Corporate only)
  signatories: Array<{ walletUserId: string; name: string; addedAt: string }>;
  minApprovalsRequired: number; // 1 = single approval, 2+ = dual/multi approval
  whitelistEnabled: boolean;
  /** Age verification gate — available to all compliance tiers */
  ageVerification?: {
    enabled: boolean;
    /** Minimum customer age in years (18–25) */
    minimumAge: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BulkPaymentBatch {
  id: string;
  businessAccountId: string;
  businessName: string;
  fileName: string;
  fileSize: number;
  totalPayments: number;
  validPayments: number;
  totalAmount: number;
  currency: 'GBP' | 'EUR';
  status:
    | 'validating'
    | 'validation_failed'
    | 'pending_approval'
    | 'approved'
    | 'rejected'
    | 'processing'
    | 'completed'
    | 'partially_completed'
    | 'failed';
  validationErrors: ValidationError[];
  payments: BulkPayment[];
  approvalId?: string;
  approvedAt?: string;
  approvedByWalletUserId?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  completedAt?: string;
  successCount?: number;
  failCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BulkPayment {
  id: string;
  batchId: string;
  rowNumber: number;
  recipientName: string;
  recipientAccountNumber?: string;
  recipientSortCode?: string;
  recipientIBAN?: string;
  recipientBIC?: string;
  recipientEmail?: string;
  recipientWalletId?: string;
  amount: number; // minor units (pence / cents)
  currency: 'GBP' | 'EUR';
  reference: string;
  description?: string;
  paymentType: 'faster_payments' | 'sepa' | 'wallet_transfer';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  ifTransferId?: string;
  failureReason?: string;
  processedAt?: string;
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
}

export interface ApprovalRequest {
  id: string;
  batchId: string;
  businessAccountId: string;
  businessName: string;
  walletUserId: string; // primary authorised approver
  additionalSignatories: string[]; // extra walletUserIds who can also approve
  minApprovalsRequired: number;
  approvals: Array<{ walletUserId: string; approvedAt: string }>; // collected sign-offs
  totalAmount: number;
  totalPayments: number;
  currency: 'GBP' | 'EUR';
  approvalToken: string;
  status: 'pending' | 'partially_approved' | 'approved' | 'rejected' | 'expired';
  notificationSentAt?: string;
  respondedAt?: string;
  expiresAt: string;
  createdAt: string;
}

export interface SavedPayee {
  id: string;
  businessAccountId: string;
  name: string;
  paymentType: 'faster_payments' | 'sepa' | 'wallet_transfer';
  accountNumber?: string;
  sortCode?: string;
  iban?: string;
  bic?: string;
  walletId?: string;
  email?: string;
  defaultReference?: string;
  currency: 'GBP' | 'EUR';
  createdAt: string;
  updatedAt: string;
}

export interface BusinessNotification {
  id: string;
  walletUserId: string;
  type:
    | 'payment_approval_required'
    | 'payment_completed'
    | 'payment_failed'
    | 'payment_partially_completed';
  title: string;
  body: string;
  data: Record<string, string>;
  read: boolean;
  createdAt: string;
}
