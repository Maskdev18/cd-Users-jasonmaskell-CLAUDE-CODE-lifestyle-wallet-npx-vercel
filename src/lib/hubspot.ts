/**
 * lifestyle.money Wallet — HubSpot API Client
 * Handles all CRM sync: contact creation, property updates, deal pipeline
 */

import type { WalletUser, Transaction, LoyaltyTier } from '@/types/wallet';

const HUBSPOT_API_BASE = 'https://api.hubapi.com';
const TOKEN = process.env.HUBSPOT_API_TOKEN!;
const PORTAL_ID = process.env.HUBSPOT_PORTAL_ID!;

// ─── Fetch wrapper ────────────────────────────────────────────────────────────

async function hubspotFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${HUBSPOT_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      `HubSpot API error ${res.status}: ${err?.message || res.statusText}`
    );
  }

  return res.json();
}

// ─── Contact mapping ──────────────────────────────────────────────────────────

/**
 * Map a WalletUser to HubSpot contact properties
 */
export function walletUserToHubspotProperties(user: Partial<WalletUser>): Record<string, string> {
  const props: Record<string, string> = {};

  if (user.email !== undefined) props.email = user.email;
  if (user.firstName !== undefined) props.firstname = user.firstName;
  if (user.lastName !== undefined) props.lastname = user.lastName;
  if (user.phone !== undefined) props.phone = user.phone;
  if (user.country !== undefined) props.country = user.country;
  if (user.dateOfBirth !== undefined) props.date_of_birth = user.dateOfBirth;

  // Wallet identity
  if (user.id !== undefined) props.wallet_id = user.id;
  if (user.walletStatus !== undefined) props.wallet_status = user.walletStatus;
  if (user.walletCreatedDate !== undefined) props.wallet_created_date = user.walletCreatedDate;
  if (user.lastTransactionDate !== undefined) props.last_transaction_date = user.lastTransactionDate;
  if (user.microWalletAccountId !== undefined) props.micro_wallet_account_id = user.microWalletAccountId;

  // KYC
  if (user.kycStatus !== undefined) props.kyc_status = user.kycStatus;
  if (user.kycProviderRef !== undefined) props.kyc_provider_ref = user.kycProviderRef;
  if (user.ageVerified !== undefined) props.age_verified = String(user.ageVerified);
  if (user.ageVerifiedDate !== undefined) props.age_verified_date = user.ageVerifiedDate;

  // Balances
  if (user.gbpBalance !== undefined) props.wallet_gbp_balance = String(user.gbpBalance);
  if (user.eurBalance !== undefined) props.wallet_eur_balance = String(user.eurBalance);
  if (user.preferredCurrency !== undefined) props.preferred_currency = user.preferredCurrency;
  if (user.totalDeposited !== undefined) props.total_deposited = String(user.totalDeposited);
  if (user.totalSpent !== undefined) props.total_spent = String(user.totalSpent);

  // Loyalty
  if (user.loyaltyPoints !== undefined) props.loyalty_points = String(user.loyaltyPoints);
  if (user.loyaltyPointsLifetime !== undefined) props.loyalty_points_lifetime = String(user.loyaltyPointsLifetime);
  if (user.loyaltyTier !== undefined) props.loyalty_tier = user.loyaltyTier;
  if (user.loyaltyTierUpdatedDate !== undefined) props.loyalty_tier_updated_date = user.loyaltyTierUpdatedDate;

  // Blockchain / Crypto
  if (user.nftTicketCount !== undefined) props.nft_ticket_count = String(user.nftTicketCount);
  if (user.cryptoWalletAddress !== undefined) props.crypto_wallet_address = user.cryptoWalletAddress;
  if (user.cryptoEnabled !== undefined) props.crypto_enabled = String(user.cryptoEnabled);

  // Marketing
  if (user.marketingOptIn !== undefined) props.marketing_opt_in = String(user.marketingOptIn);
  if (user.marketingOptInDate !== undefined) props.marketing_opt_in_date = user.marketingOptInDate;
  if (user.walletAppVersion !== undefined) props.wallet_app_version = user.walletAppVersion;

  // Lifecycle
  props.lifecyclestage = 'customer';

  return props;
}

// ─── Contact CRUD ─────────────────────────────────────────────────────────────

/**
 * Create a new HubSpot contact for a wallet user
 */
export async function createHubSpotContact(user: Partial<WalletUser>): Promise<string> {
  const response = await hubspotFetch<{ id: string }>('/crm/v3/objects/contacts', {
    method: 'POST',
    body: JSON.stringify({
      properties: walletUserToHubspotProperties(user),
    }),
  });
  return response.id;
}

/**
 * Update an existing HubSpot contact
 */
export async function updateHubSpotContact(
  contactId: string,
  updates: Partial<WalletUser>
): Promise<void> {
  await hubspotFetch(`/crm/v3/objects/contacts/${contactId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      properties: walletUserToHubspotProperties(updates),
    }),
  });
}

/**
 * Find a HubSpot contact by email
 */
export async function findContactByEmail(email: string): Promise<string | null> {
  const response = await hubspotFetch<{
    results: Array<{ id: string }>;
  }>('/crm/v3/objects/contacts/search', {
    method: 'POST',
    body: JSON.stringify({
      filterGroups: [
        {
          filters: [{ propertyName: 'email', operator: 'EQ', value: email }],
        },
      ],
      properties: ['email'],
      limit: 1,
    }),
  });

  return response.results?.[0]?.id ?? null;
}

/**
 * Find a contact by wallet ID
 */
export async function findContactByWalletId(walletId: string): Promise<string | null> {
  const response = await hubspotFetch<{
    results: Array<{ id: string }>;
  }>('/crm/v3/objects/contacts/search', {
    method: 'POST',
    body: JSON.stringify({
      filterGroups: [
        {
          filters: [{ propertyName: 'wallet_id', operator: 'EQ', value: walletId }],
        },
      ],
      properties: ['wallet_id'],
      limit: 1,
    }),
  });

  return response.results?.[0]?.id ?? null;
}

// ─── Wallet-specific sync events ──────────────────────────────────────────────

/**
 * Sync wallet registration — called once on sign-up
 */
export async function syncWalletRegistration(user: WalletUser): Promise<void> {
  const existingId = await findContactByEmail(user.email);
  if (existingId) {
    await updateHubSpotContact(existingId, {
      ...user,
      hubspotContactId: existingId,
    });
  } else {
    await createHubSpotContact(user);
  }
}

/**
 * Sync after a transaction completes
 */
export async function syncTransactionToHubSpot(
  contactId: string,
  transaction: Transaction,
  updatedBalances: { gbp: number; eur: number; totalSpent: number },
  newLoyaltyPoints: number,
  newLoyaltyTier: LoyaltyTier
): Promise<void> {
  await updateHubSpotContact(contactId, {
    gbpBalance: updatedBalances.gbp,
    eurBalance: updatedBalances.eur,
    totalSpent: updatedBalances.totalSpent,
    loyaltyPoints: newLoyaltyPoints,
    loyaltyTier: newLoyaltyTier,
    lastTransactionDate: new Date().toISOString(),
  });
}

/**
 * Sync KYC status update
 */
export async function syncKycStatus(
  contactId: string,
  kycStatus: WalletUser['kycStatus'],
  kycProviderRef: string,
  ageVerified: boolean
): Promise<void> {
  await updateHubSpotContact(contactId, {
    kycStatus,
    kycProviderRef,
    ageVerified,
    ageVerifiedDate: ageVerified ? new Date().toISOString() : undefined,
    walletStatus: ageVerified ? 'active' : 'pending_kyc',
  });
}

/**
 * Sync loyalty tier upgrade
 */
export async function syncLoyaltyTierUpgrade(
  contactId: string,
  newTier: LoyaltyTier,
  points: number,
  lifetimePoints: number
): Promise<void> {
  await updateHubSpotContact(contactId, {
    loyaltyTier: newTier,
    loyaltyPoints: points,
    loyaltyPointsLifetime: lifetimePoints,
    loyaltyTierUpdatedDate: new Date().toISOString(),
  });
}

/**
 * Sync crypto wallet connection
 */
export async function syncCryptoWalletConnection(
  contactId: string,
  cryptoWalletAddress: string
): Promise<void> {
  await updateHubSpotContact(contactId, {
    cryptoWalletAddress,
    cryptoEnabled: true,
  });
}

/**
 * Sync NFT ticket mint
 */
export async function syncTicketMint(
  contactId: string,
  newTicketCount: number
): Promise<void> {
  await updateHubSpotContact(contactId, {
    nftTicketCount: newTicketCount,
    lastTransactionDate: new Date().toISOString(),
  });
}

// ─── Deal pipeline ────────────────────────────────────────────────────────────

/**
 * Create a wallet onboarding deal when user registers
 * Tracks the funnel: Registration → KYC → Active
 */
export async function createOnboardingDeal(
  contactId: string,
  user: WalletUser
): Promise<string> {
  const response = await hubspotFetch<{ id: string }>('/crm/v3/objects/deals', {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        dealname: `Wallet Onboarding — ${user.email}`,
        dealstage: 'appointmentscheduled', // First stage — maps to "Registration"
        pipeline: 'default',
        closedate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        amount: '0',
        description: `lifestyle.money wallet onboarding for ${user.email}. Wallet ID: ${user.id}`,
      },
    }),
  });

  const dealId = response.id;

  // Associate deal with contact
  await hubspotFetch(
    `/crm/v3/objects/deals/${dealId}/associations/contacts/${contactId}/deal_to_contact`,
    { method: 'PUT' }
  );

  return dealId;
}

// ─── Utility ──────────────────────────────────────────────────────────────────

export function getHubSpotContactUrl(contactId: string): string {
  return `https://app-eu1.hubspot.com/contacts/${PORTAL_ID}/record/0-1/${contactId}`;
}
