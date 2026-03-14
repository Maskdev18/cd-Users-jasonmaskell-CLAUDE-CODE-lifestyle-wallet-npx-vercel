/**
 * lifestyle.money Wallet — Greengage Fund Custody Layer
 *
 * Greengage (https://www.greengage.co) acts as the fund custodian:
 * - Regulated via Modulr FS Limited (FCA EMI, FRN: 900573)
 * - Holds pooled GBP and EUR accounts on behalf of lifestyle.money
 * - Integrated Finance (IF) routes all transactions through Greengage
 *
 * ── How the money flows ──────────────────────────────────────────────────────
 *
 * DEPOSIT (user adds money):
 *   User bank → Greengage pool account (GBP or EUR)
 *     → IF credits user's Transaction Account ledger
 *       → HubSpot updated → Loyalty points earned
 *
 * PAYMENT (user spends):
 *   IF debits user's Transaction Account
 *     → Greengage pool account reduced
 *       → Greengage sends outgoing payment to merchant/recipient
 *
 * FX (GBP ↔ EUR):
 *   IF exchange quote → execute → IF moves value between accounts
 *     → Greengage handles underlying FX settlement
 *
 * ── Configuration (done in IF dashboard, not in code) ───────────────────────
 *
 * 1. Contact IF support to add Greengage as a bank account provider
 * 2. Provide Greengage GBP account details (sort code + account number)
 * 3. Provide Greengage EUR account details (BIC + IBAN)
 * 4. IF support links them as bank accounts in your instance
 * 5. All new user Transaction Accounts will be backed by those Greengage accounts
 *
 * ── What to tell IF when setting up Greengage ───────────────────────────────
 *
 * You will need to provide IF with:
 *   - Greengage GBP sort code:     obtained from your Greengage relationship manager
 *   - Greengage GBP account number: obtained from your Greengage relationship manager
 *   - Greengage EUR IBAN:           obtained from your Greengage relationship manager
 *   - Greengage EUR BIC/SWIFT:      obtained from your Greengage relationship manager
 *
 * ── No direct API to Greengage ───────────────────────────────────────────────
 *
 * Greengage operates as a relationship-based e-money platform. They do not
 * expose a public REST API. All programmatic interaction happens via IF.
 * For statements and reconciliation, your Greengage relationship manager
 * can provide MT940 / CSV exports or a portal login.
 */

// ─── Pool account config (populated from your Greengage RM) ──────────────────

export interface GreengageAccountConfig {
  currency:      'GBP' | 'EUR';
  accountName:   string;
  ifBankAccountId: string;       // The IF bank account ID after IF support sets it up
  // GBP fields
  sortCode?:     string;
  accountNumber?: string;
  // EUR fields
  iban?:         string;
  bic?:          string;
}

export const GREENGAGE_ACCOUNTS: GreengageAccountConfig[] = [
  {
    currency:         'GBP',
    accountName:      'lifestyle.money GBP Pool',
    ifBankAccountId:  process.env.GREENGAGE_IF_GBP_BANK_ACCOUNT_ID ?? '',
    sortCode:         process.env.GREENGAGE_GBP_SORT_CODE ?? '',
    accountNumber:    process.env.GREENGAGE_GBP_ACCOUNT_NUMBER ?? '',
  },
  {
    currency:         'EUR',
    accountName:      'lifestyle.money EUR Pool',
    ifBankAccountId:  process.env.GREENGAGE_IF_EUR_BANK_ACCOUNT_ID ?? '',
    iban:             process.env.GREENGAGE_EUR_IBAN ?? '',
    bic:              process.env.GREENGAGE_EUR_BIC ?? '',
  },
];

// ─── Deposit reference format ─────────────────────────────────────────────────

/**
 * Generate a unique payment reference for a user's deposit
 * User quotes this reference when sending money to the Greengage pool account
 */
export function generateDepositReference(walletId: string): string {
  const short = walletId.replace(/-/g, '').slice(0, 8).toUpperCase();
  return `LM${short}`;
}

/**
 * Get deposit instructions to show the user
 * (How they send money into their wallet via Greengage pool account)
 */
export function getDepositInstructions(
  walletId: string,
  currency: 'GBP' | 'EUR'
): {
  accountName:    string;
  reference:      string;
  sortCode?:      string;
  accountNumber?: string;
  iban?:          string;
  bic?:           string;
  instructions:   string;
} {
  const account = GREENGAGE_ACCOUNTS.find((a) => a.currency === currency);
  const reference = generateDepositReference(walletId);

  if (currency === 'GBP') {
    return {
      accountName:   account?.accountName ?? 'lifestyle.money GBP',
      reference,
      sortCode:      account?.sortCode ?? process.env.GREENGAGE_GBP_SORT_CODE ?? 'PENDING',
      accountNumber: account?.accountNumber ?? process.env.GREENGAGE_GBP_ACCOUNT_NUMBER ?? 'PENDING',
      instructions: `Send GBP from your bank using Faster Payments. Use reference "${reference}" exactly — funds will credit your wallet automatically.`,
    };
  }

  return {
    accountName: account?.accountName ?? 'lifestyle.money EUR',
    reference,
    iban:        account?.iban ?? process.env.GREENGAGE_EUR_IBAN ?? 'PENDING',
    bic:         account?.bic  ?? process.env.GREENGAGE_EUR_BIC  ?? 'PENDING',
    instructions: `Send EUR by SEPA bank transfer. Use reference "${reference}" exactly — funds will credit your wallet within 1 business day.`,
  };
}

// ─── Reconciliation helpers ───────────────────────────────────────────────────

export interface ReconciliationRecord {
  walletId:       string;
  currency:       'GBP' | 'EUR';
  ifBalance:      number;          // Minor units — from IF API
  depositRef:     string;          // Greengage reference
  lastCheckedAt:  string;
}

/**
 * Formats a reconciliation record for logging / audit trail
 */
export function formatReconciliationRecord(record: ReconciliationRecord): string {
  const amount = (record.ifBalance / 100).toFixed(2);
  return `[RECON] Wallet ${record.walletId.slice(0, 8)} | ${record.currency} ${amount} | ref: ${record.depositRef} | ${record.lastCheckedAt}`;
}

// ─── Safeguarding summary ─────────────────────────────────────────────────────

/**
 * Regulatory context:
 *
 * Greengage is a distributor of Modulr FS Limited (FCA EMI, FRN: 900573).
 * Under the E-Money Regulations 2011, Modulr is required to safeguard
 * customer funds in segregated accounts.
 *
 * Funds in Greengage accounts are NOT covered by FSCS.
 * lifestyle.money should clearly communicate this to users in:
 * - Onboarding terms and conditions
 * - Wallet dashboard ("Your funds are safeguarded by Modulr FS Ltd")
 * - FAQ / help centre
 *
 * Reference: https://www.fca.org.uk/firms/electronic-money-institutions
 */
export const SAFEGUARDING_DISCLAIMER =
  'Your funds are held in safeguarded accounts by Modulr FS Limited, ' +
  'an FCA-authorised Electronic Money Institution (FRN: 900573). ' +
  'This is not a bank deposit and is not covered by the FSCS.';
