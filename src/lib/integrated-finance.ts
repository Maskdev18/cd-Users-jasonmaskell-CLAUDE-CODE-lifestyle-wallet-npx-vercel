/**
 * lifestyle.money Wallet — Integrated Finance API Client
 *
 * Auth:    OAuth 2.0 + JWT Assertion (RSA-4096)
 * Sandbox: https://sandbox-api.integrated.finance/v1/{instanceId}/
 * Prod:    https://api.integrated.finance/v1/{instanceId}/
 *
 * Docs: https://developer.integrated.finance/docs
 */

import { SignJWT, importPKCS8 } from 'jose';
import { v4 as uuidv4 } from 'uuid';

// ─── Config ───────────────────────────────────────────────────────────────────

const IS_SANDBOX = process.env.IF_ENVIRONMENT !== 'production';

const IF_BASE_URL = IS_SANDBOX
  ? 'https://sandbox-api.integrated.finance'
  : 'https://api.integrated.finance';

const IF_TOKEN_URL = IS_SANDBOX
  ? 'https://sandbox-account.integrated.finance/auth/realms/ifp/protocol/openid-connect/token'
  : 'https://account.integrated.finance/auth/realms/ifp/protocol/openid-connect/token';

const INSTANCE_ID   = process.env.IF_INSTANCE_ID!;
const CLIENT_ID     = process.env.IF_CLIENT_ID!;
const PRIVATE_KEY   = process.env.IF_PRIVATE_KEY!;         // PEM RSA-4096 private key
const KEY_ID        = process.env.IF_KEY_ID!;              // Key ID from IF dashboard

const API_BASE = `${IF_BASE_URL}/v1/${INSTANCE_ID}`;

// ─── Token cache ──────────────────────────────────────────────────────────────

let cachedToken: { value: string; expiresAt: number } | null = null;

/**
 * Get a valid Bearer token, using cache if still valid
 */
async function getAccessToken(): Promise<string> {
  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.value;
  }

  // Build signed JWT assertion
  const privateKey = await importPKCS8(
    PRIVATE_KEY.replace(/\\n/g, '\n'),   // Handle escaped newlines in env var
    'RS256'
  );

  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: KEY_ID })
    .setIssuer(CLIENT_ID)
    .setSubject(CLIENT_ID)
    .setAudience(IF_TOKEN_URL)
    .setJti(uuidv4())
    .setIssuedAt(now)
    .setExpirationTime(now + 600)        // 10 minute max assertion lifetime
    .sign(privateKey);

  // Exchange assertion for access token
  const params = new URLSearchParams({
    grant_type:            'urn:ietf:params:oauth:grant-type:jwt-bearer',
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    client_assertion:      assertion,
    client_id:             CLIENT_ID,
  });

  const res = await fetch(IF_TOKEN_URL, {
    method:  'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body:    params.toString(),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`IF auth failed ${res.status}: ${err}`);
  }

  const data = await res.json();

  cachedToken = {
    value:     data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  return cachedToken.value;
}

// ─── Request helper ───────────────────────────────────────────────────────────

async function ifFetch<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  // In sandbox without real credentials, return mock data
  if (!INSTANCE_ID || !CLIENT_ID || !PRIVATE_KEY) {
    return mockResponse<T>(method, path, body);
  }

  const token = await getAccessToken();

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization:  `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept:         'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      `IF API ${res.status} on ${method} ${path}: ${err?.message || res.statusText}`
    );
  }

  return res.json();
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type IFCurrency = 'GBP' | 'EUR' | 'USD';

export interface IFClient {
  id:        string;
  reference: string;           // Your internal wallet ID
  status:    'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  type:      'INDIVIDUAL' | 'BUSINESS';
}

export interface IFAccount {
  id:             string;
  clientId:       string;
  currency:       IFCurrency;
  status:         'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  type:           'TRANSACTION';
  balance:        number;      // Minor units (pence / cents)
  availableBalance: number;
  iban?:          string;
  accountNumber?: string;
  sortCode?:      string;
  bic?:           string;
}

export interface IFTransaction {
  id:          string;
  accountId:   string;
  type:        'CREDIT' | 'DEBIT';
  status:      'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  amount:      number;
  currency:    IFCurrency;
  description: string;
  reference:   string;
  createdAt:   string;
  completedAt?: string;
}

export interface IFTransferRequest {
  accountId:         string;
  amount:            number;
  currency:          IFCurrency;
  description:       string;
  reference:         string;
  beneficiaryAccountId?: string;   // Internal transfer
  beneficiaryBankAccountId?: string; // External transfer
}

export interface IFExchangeQuote {
  id:              string;
  sellCurrency:    IFCurrency;
  buyCurrency:     IFCurrency;
  sellAmount:      number;
  buyAmount:       number;
  rate:            number;
  fee:             number;
  expiresAt:       string;
}

// ─── Client (wallet user) ─────────────────────────────────────────────────────

/**
 * Create an IF client for a new wallet user
 * Called on registration, after KYC is verified
 */
export async function createIFClient(params: {
  walletId:    string;
  email:       string;
  firstName:   string;
  lastName:    string;
  dateOfBirth: string;
  phone:       string;
  address: {
    line1:    string;
    line2?:   string;
    city:     string;
    postcode: string;
    country:  string;
  };
}): Promise<IFClient> {
  return ifFetch<IFClient>('POST', '/clients', {
    data: {
      type:        'INDIVIDUAL',
      reference:   params.walletId,
      email:       params.email,
      firstName:   params.firstName,
      lastName:    params.lastName,
      dateOfBirth: params.dateOfBirth,
      phone:       params.phone,
      address: {
        addressLine1: params.address.line1,
        addressLine2: params.address.line2,
        city:         params.address.city,
        postcode:     params.address.postcode,
        country:      params.address.country,
      },
    },
  });
}

/**
 * Get an existing IF client by their IF client ID
 */
export async function getIFClient(clientId: string): Promise<IFClient> {
  return ifFetch<IFClient>('GET', `/clients/${clientId}`);
}

// ─── Accounts ─────────────────────────────────────────────────────────────────

/**
 * Create a transaction account for a client in a given currency
 * Call once for GBP and once for EUR on successful KYC
 */
export async function createIFAccount(
  clientId: string,
  currency: IFCurrency
): Promise<IFAccount> {
  return ifFetch<IFAccount>('POST', '/accounts', {
    data: {
      clientId,
      currency,
      type: 'TRANSACTION',
    },
  });
}

/**
 * Create both GBP and EUR accounts for a client simultaneously
 */
export async function createBothAccounts(clientId: string): Promise<{
  gbp: IFAccount;
  eur: IFAccount;
}> {
  const [gbp, eur] = await Promise.all([
    createIFAccount(clientId, 'GBP'),
    createIFAccount(clientId, 'EUR'),
  ]);
  return { gbp, eur };
}

/**
 * Get account details including live balance
 */
export async function getIFAccount(accountId: string): Promise<IFAccount> {
  return ifFetch<IFAccount>('GET', `/accounts/${accountId}`);
}

/**
 * Get live balances for both GBP and EUR accounts
 */
export async function getLiveBalances(
  gbpAccountId: string,
  eurAccountId: string
): Promise<{ gbp: number; eur: number }> {
  const [gbpAccount, eurAccount] = await Promise.all([
    getIFAccount(gbpAccountId),
    getIFAccount(eurAccountId),
  ]);
  return {
    gbp: gbpAccount.availableBalance,
    eur: eurAccount.availableBalance,
  };
}

/**
 * List all accounts for a client
 */
export async function listClientAccounts(clientId: string): Promise<IFAccount[]> {
  const res = await ifFetch<{ data: IFAccount[] }>('GET', `/accounts?clientId=${clientId}`);
  return res.data;
}

// ─── Transactions / Statements ────────────────────────────────────────────────

/**
 * Get transaction history for an account
 */
export async function getAccountStatements(
  accountId: string,
  page = 0,
  size = 20
): Promise<{ transactions: IFTransaction[]; total: number }> {
  const res = await ifFetch<{
    data: IFTransaction[];
    metadata: { total: number };
  }>('GET', `/accounts/${accountId}/statements?metadata.page.number=${page}&metadata.page.size=${size}`);

  return {
    transactions: res.data,
    total:        res.metadata?.total ?? 0,
  };
}

// ─── Outgoing Transfers ───────────────────────────────────────────────────────

/**
 * Initiate a payment from a user's wallet
 */
export async function createOutgoingTransfer(
  transfer: IFTransferRequest
): Promise<{ id: string; status: string; reference: string }> {
  return ifFetch('POST', '/outgoing-transfers', {
    data: {
      accountId:               transfer.accountId,
      amount:                  transfer.amount,
      currency:                transfer.currency,
      description:             transfer.description,
      reference:               transfer.reference,
      beneficiaryAccountId:    transfer.beneficiaryAccountId,
      beneficiaryBankAccountId: transfer.beneficiaryBankAccountId,
    },
  });
}

// ─── Currency Exchange (GBP ↔ EUR) ───────────────────────────────────────────

/**
 * Get an FX quote before executing an exchange
 */
export async function getExchangeQuote(params: {
  sellAccountId: string;
  buyAccountId:  string;
  sellCurrency:  IFCurrency;
  buyCurrency:   IFCurrency;
  sellAmount:    number;
}): Promise<IFExchangeQuote> {
  return ifFetch<IFExchangeQuote>('POST', '/exchange/quote', {
    data: {
      sellAccountId: params.sellAccountId,
      buyAccountId:  params.buyAccountId,
      sellCurrency:  params.sellCurrency,
      buyCurrency:   params.buyCurrency,
      sellAmount:    params.sellAmount,
    },
  });
}

/**
 * Execute an FX exchange using a quoted rate
 */
export async function executeExchange(quoteId: string): Promise<{
  id:     string;
  status: string;
  rate:   number;
}> {
  return ifFetch('POST', '/exchange/transactions', {
    data: { quoteId },
  });
}

// ─── Sandbox mock responses ───────────────────────────────────────────────────
// Used when IF_INSTANCE_ID / IF_CLIENT_ID / IF_PRIVATE_KEY are not set

function mockResponse<T>(method: string, path: string, _body?: unknown): T {
  const now = new Date().toISOString();

  if (path.startsWith('/clients') && method === 'POST') {
    return {
      id:        `if-client-${uuidv4().slice(0, 8)}`,
      reference: 'sandbox',
      status:    'ACTIVE',
      type:      'INDIVIDUAL',
    } as unknown as T;
  }

  if (path.startsWith('/accounts') && method === 'POST') {
    const body = _body as { data?: { currency?: string } };
    const currency = body?.data?.currency ?? 'GBP';
    return {
      id:               `if-acc-${currency.toLowerCase()}-${uuidv4().slice(0, 8)}`,
      clientId:         'sandbox-client',
      currency,
      status:           'ACTIVE',
      type:             'TRANSACTION',
      balance:          0,
      availableBalance: 0,
      accountNumber:    '12345678',
      sortCode:         currency === 'GBP' ? '40-00-00' : undefined,
      iban:             currency === 'EUR' ? 'GB29NWBK60161331926819' : undefined,
    } as unknown as T;
  }

  if (path.includes('/statements')) {
    return { data: [], metadata: { total: 0 } } as unknown as T;
  }

  if (path === '/outgoing-transfers') {
    return {
      id:        `if-tx-${uuidv4().slice(0, 8)}`,
      status:    'PENDING',
      reference: `REF-${Date.now()}`,
    } as unknown as T;
  }

  if (path === '/exchange/quote') {
    const body = _body as { data?: { sellAmount?: number } };
    const sell = body?.data?.sellAmount ?? 10000;
    return {
      id:           `if-quote-${uuidv4().slice(0, 8)}`,
      sellCurrency: 'GBP',
      buyCurrency:  'EUR',
      sellAmount:   sell,
      buyAmount:    Math.round(sell * 1.16),
      rate:         1.16,
      fee:          Math.round(sell * 0.005),
      expiresAt:    new Date(Date.now() + 30_000).toISOString(),
    } as unknown as T;
  }

  if (path === '/exchange/transactions') {
    return {
      id:     `if-exchange-${uuidv4().slice(0, 8)}`,
      status: 'COMPLETED',
      rate:   1.16,
    } as unknown as T;
  }

  // Generic account GET
  if (path.match(/\/accounts\/[^/]+$/) && method === 'GET') {
    return {
      id:               path.split('/').pop(),
      status:           'ACTIVE',
      type:             'TRANSACTION',
      balance:          15000,
      availableBalance: 15000,
      currency:         'GBP',
    } as unknown as T;
  }

  return {} as T;
}

// ─── Utility ──────────────────────────────────────────────────────────────────

/**
 * Format a minor-unit amount to display string
 */
export function formatIFAmount(minorUnits: number, currency: IFCurrency): string {
  return new Intl.NumberFormat('en-GB', {
    style:    'currency',
    currency: currency,
  }).format(minorUnits / 100);
}
