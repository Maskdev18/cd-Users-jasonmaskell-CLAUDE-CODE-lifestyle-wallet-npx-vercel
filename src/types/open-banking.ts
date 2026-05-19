export interface SaltEdgeCustomer {
  id: string;
  identifier: string;
  created_at: string;
}

export interface SaltEdgeConnection {
  id: string;
  provider_name: string;
  provider_code: string;
  status: 'active' | 'inactive' | 'disabled';
  last_success_at: string | null;
  created_at: string;
  country_code: string;
}

export interface SaltEdgeAccount {
  id: string;
  connection_id: string;
  name: string;
  nature: string; // 'account' | 'savings' | 'card' | 'credit' | etc.
  balance: number;
  currency_code: string;
  iban?: string;
  account_number?: string;
  sort_code?: string;
}

export interface SaltEdgeTransaction {
  id: string;
  account_id: string;
  duplicated: boolean;
  mode: string;
  status: 'posted' | 'pending';
  made_on: string; // YYYY-MM-DD
  amount: number;
  currency_code: string;
  description: string;
  category: string;
  created_at: string;
  updated_at: string;
}

export interface ConnectedBank {
  connectionId: string;
  providerName: string;
  providerCode: string;
  countryCode: string;
  status: string;
  lastRefreshed: string | null;
  connectedAt: string;
}
