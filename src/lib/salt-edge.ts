/**
 * Salt Edge Open Banking API client (v5)
 * Docs: https://docs.saltedge.com/account_information/v5/
 *
 * Env vars:
 *   SALT_EDGE_APP_ID   — from Salt Edge dashboard
 *   SALT_EDGE_SECRET   — from Salt Edge dashboard
 *
 * Sandbox mode: when credentials not set, returns mock data so the
 * app works without a Salt Edge account.
 */

import type {
  SaltEdgeConnection,
  SaltEdgeAccount,
  SaltEdgeTransaction,
} from '@/types/open-banking';

// ─── Sandbox mock data ────────────────────────────────────────────────────────

const SANDBOX_CUSTOMER_ID = 'sandbox-customer-001';

const SANDBOX_CONNECTIONS: SaltEdgeConnection[] = [
  {
    id: 'sandbox-conn-001',
    provider_name: 'Monzo',
    provider_code: 'monzo',
    status: 'active',
    last_success_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    country_code: 'GB',
  },
];

const SANDBOX_ACCOUNTS: SaltEdgeAccount[] = [
  {
    id: 'sandbox-acc-001',
    connection_id: 'sandbox-conn-001',
    name: 'Current Account',
    nature: 'account',
    balance: 2450.75,
    currency_code: 'GBP',
    iban: 'GB29NWBK60161331926819',
  },
  {
    id: 'sandbox-acc-002',
    connection_id: 'sandbox-conn-001',
    name: 'Savings',
    nature: 'savings',
    balance: 8200.0,
    currency_code: 'GBP',
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isSandbox(): boolean {
  return !process.env.SALT_EDGE_APP_ID || !process.env.SALT_EDGE_SECRET;
}

async function saltEdgeFetch(path: string, options?: RequestInit): Promise<unknown> {
  const res = await fetch(`https://www.saltedge.com/api/v5${path}`, {
    ...options,
    headers: {
      'App-id': process.env.SALT_EDGE_APP_ID!,
      'Secret': process.env.SALT_EDGE_SECRET!,
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Salt Edge API error ${res.status}: ${err}`);
  }
  return res.json();
}

// ─── Exported functions ───────────────────────────────────────────────────────

/**
 * Get or create a Salt Edge customer for the given wallet user ID.
 * Returns the Salt Edge customer ID string.
 */
export async function createOrGetCustomer(walletUserId: string): Promise<string> {
  if (isSandbox()) return SANDBOX_CUSTOMER_ID;

  try {
    const res = (await saltEdgeFetch('/customers', {
      method: 'POST',
      body: JSON.stringify({ data: { identifier: walletUserId } }),
    })) as { data: { id: string } };
    return res.data.id;
  } catch (err: unknown) {
    // 422 means customer already exists — fetch by identifier
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('422')) {
      const existing = (await saltEdgeFetch(
        `/customers?identifier=${encodeURIComponent(walletUserId)}`,
      )) as { data: Array<{ id: string }> };
      return existing.data[0].id;
    }
    throw err;
  }
}

/**
 * Create a Salt Edge Connect session and return the connect URL.
 */
export async function createConnectSession(
  saltEdgeCustomerId: string,
  returnTo: string,
): Promise<string> {
  if (isSandbox()) return 'https://www.saltedge.com/connect?demo=true';

  const res = (await saltEdgeFetch('/connect_sessions/create', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        customer_id: saltEdgeCustomerId,
        consent: {
          scopes: ['account_details', 'transactions_details'],
          period_days: 90,
        },
        attempt: { return_to: returnTo },
      },
    }),
  })) as { data: { connect_url: string } };

  return res.data.connect_url;
}

/**
 * Return all connections for the given Salt Edge customer.
 */
export async function getConnections(saltEdgeCustomerId: string): Promise<SaltEdgeConnection[]> {
  if (isSandbox()) return SANDBOX_CONNECTIONS;

  const res = (await saltEdgeFetch(
    `/connections?customer_id=${encodeURIComponent(saltEdgeCustomerId)}`,
  )) as { data: SaltEdgeConnection[] };
  return res.data;
}

/**
 * Return all accounts for a given connection.
 */
export async function getAccounts(connectionId: string): Promise<SaltEdgeAccount[]> {
  if (isSandbox()) {
    return connectionId === 'sandbox-conn-001' || connectionId.startsWith('sandbox')
      ? SANDBOX_ACCOUNTS
      : SANDBOX_ACCOUNTS.filter((a) => a.connection_id === connectionId);
  }

  const res = (await saltEdgeFetch(
    `/accounts?connection_id=${encodeURIComponent(connectionId)}`,
  )) as { data: SaltEdgeAccount[] };
  return res.data;
}

/**
 * Return transactions for a connection, optionally filtered by account / from date.
 */
export async function getTransactions(
  connectionId: string,
  accountId?: string,
  fromDate?: string,
): Promise<SaltEdgeTransaction[]> {
  if (isSandbox()) return [];

  let url = `/transactions?connection_id=${encodeURIComponent(connectionId)}`;
  if (accountId) url += `&account_id=${encodeURIComponent(accountId)}`;
  if (fromDate)  url += `&from_date=${encodeURIComponent(fromDate)}`;

  const res = (await saltEdgeFetch(url)) as { data: SaltEdgeTransaction[] };
  return res.data;
}

/**
 * Trigger a refresh for an existing connection.
 */
export async function refreshConnection(connectionId: string): Promise<void> {
  if (isSandbox()) return;
  await saltEdgeFetch(`/connections/${encodeURIComponent(connectionId)}/refresh`, {
    method: 'PUT',
  });
}

/**
 * Delete / disconnect a connection.
 */
export async function removeConnection(connectionId: string): Promise<void> {
  if (isSandbox()) return;
  await saltEdgeFetch(`/connections/${encodeURIComponent(connectionId)}`, {
    method: 'DELETE',
  });
}
