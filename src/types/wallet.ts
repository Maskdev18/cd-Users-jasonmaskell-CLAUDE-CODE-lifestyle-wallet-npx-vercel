// ─── lifestyle.money Wallet — Core Types ─────────────────────────────────────

import type { ConnectedBank } from './open-banking';

export type Currency = 'GBP' | 'EUR' | 'USD';

export type WalletStatus =
  | 'pending_registration'
  | 'pending_kyc'
  | 'active'
  | 'suspended'
  | 'closed';

export type KycStatus =
  | 'not_started'
  | 'in_progress'
  | 'pending_review'
  | 'verified'
  | 'failed'
  | 'expired';

export type LoyaltyTier = 'bronze' | 'silver' | 'gold' | 'platinum';

// ─── Wallet User ──────────────────────────────────────────────────────────────

export interface WalletUser {
  id: string;                        // Internal wallet UUID
  hubspotContactId: string;          // HubSpot CRM contact ID
  microWalletAccountId?: string;     // Third-party micro wallet account ID

  // Identity
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dateOfBirth?: string;              // ISO date string
  country: string;

  // Wallet state
  walletStatus: WalletStatus;
  walletCreatedDate: string;
  lastTransactionDate?: string;

  // KYC / Age
  kycStatus: KycStatus;
  kycProviderRef?: string;
  ageVerified: boolean;
  ageVerifiedDate?: string;

  // Balances (stored in minor units — pence / cents)
  gbpBalance: number;
  eurBalance: number;
  preferredCurrency: Currency;
  totalDeposited: number;            // Lifetime GBP equivalent
  totalSpent: number;                // Lifetime GBP equivalent

  // Loyalty
  loyaltyPoints: number;
  loyaltyPointsLifetime: number;
  loyaltyTier: LoyaltyTier;
  loyaltyTierUpdatedDate?: string;

  // Blockchain / Crypto
  nftTicketCount: number;
  cryptoWalletAddress?: string;
  cryptoEnabled: boolean;

  // Marketing
  marketingOptIn: boolean;
  marketingOptInDate?: string;

  // Push notifications
  fcmToken?: string;

  // Meta
  walletAppVersion: string;

  // Open Banking
  saltEdgeCustomerId?: string;
  connectedBanks?: ConnectedBank[];
}

// ─── Transaction ──────────────────────────────────────────────────────────────

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'payment'
  | 'transfer_in'
  | 'transfer_out'
  | 'loyalty_redemption'
  | 'refund';

export type TransactionStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface Transaction {
  id: string;
  walletUserId: string;
  type: TransactionType;
  status: TransactionStatus;
  currency: Currency;
  amount: number;                    // Minor units
  description: string;
  reference: string;
  merchantName?: string;
  loyaltyPointsEarned?: number;
  createdAt: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
}

// ─── QR Payment ───────────────────────────────────────────────────────────────

export type QrType = 'static' | 'dynamic';
export type QrAction = 'receive' | 'pay' | 'ticket';

export interface QrPaymentData {
  walletId: string;
  type: QrType;
  action: QrAction;
  currency?: Currency;
  amount?: number;                   // Minor units, optional for static
  reference?: string;
  description?: string;
  expiresAt?: string;                // ISO datetime, for dynamic QR
  ticketId?: string;                 // For blockchain ticket QR
}

// ─── Loyalty ──────────────────────────────────────────────────────────────────

export interface LoyaltyTierConfig {
  tier: LoyaltyTier;
  label: string;
  minPoints: number;
  maxPoints: number | null;
  pointsPerGbp: number;
  colour: string;
  benefits: string[];
}

export const LOYALTY_TIERS: LoyaltyTierConfig[] = [
  {
    tier: 'bronze',
    label: 'Bronze',
    minPoints: 0,
    maxPoints: 4999,
    pointsPerGbp: 10,
    colour: '#CD7F32',
    benefits: ['10 points per £1 spent', 'Exclusive member offers'],
  },
  {
    tier: 'silver',
    label: 'Silver',
    minPoints: 5000,
    maxPoints: 19999,
    pointsPerGbp: 15,
    colour: '#C0C0C0',
    benefits: ['15 points per £1 spent', 'Priority customer support', 'Early access to tickets'],
  },
  {
    tier: 'gold',
    label: 'Gold',
    minPoints: 20000,
    maxPoints: 49999,
    pointsPerGbp: 20,
    colour: '#FFD700',
    benefits: ['20 points per £1 spent', 'VIP event access', 'Zero transaction fees', 'Dedicated account manager'],
  },
  {
    tier: 'platinum',
    label: 'Platinum',
    minPoints: 50000,
    maxPoints: null,
    pointsPerGbp: 25,
    colour: '#E5E4E2',
    benefits: ['25 points per £1 spent', 'Concierge service', 'Exclusive platinum events', 'Gold/silver investment access'],
  },
];

// ─── Marketing Listing ────────────────────────────────────────────────────────

export interface MarketingListing {
  id: string;
  title: string;
  description: string;
  category: string;
  imageUrl?: string;
  ctaLabel: string;
  ctaUrl: string;
  targetTiers?: LoyaltyTier[];     // null = all tiers
  expiresAt?: string;
  isActive: boolean;
  createdAt: string;
}

// ─── Blockchain Ticket ────────────────────────────────────────────────────────

export interface BlockchainTicket {
  tokenId: string;
  contractAddress: string;
  chain: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  seatInfo?: string;
  ownerWalletAddress: string;
  metadataUri: string;
  mintedAt: string;
  isUsed: boolean;
  qrData: string;                   // Encoded verification data
}

// ─── API Response helpers ─────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}
