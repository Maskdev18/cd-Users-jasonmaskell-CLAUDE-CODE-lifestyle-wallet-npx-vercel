/**
 * AML (Anti-Money Laundering) Rules Engine
 * Transaction monitoring — runs before any outgoing transfer is executed.
 *
 * Risk levels:
 *   HIGH   → BLOCK the transaction
 *   MEDIUM → REVIEW (flag for compliance team; allowed in sandbox)
 *   LOW    → ALLOW (flagged but not blocked)
 *   null   → ALLOW (clean)
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Transaction {
  id?: string;
  amount: number;       // minor units (pence / cents)
  currency: string;     // 'GBP' | 'EUR' | 'USD'
  createdAt: string;    // ISO timestamp
}

export interface AMLContext {
  userId: string;
  amount: number;                       // minor units of the new transaction
  currency: string;
  transactionType: string;              // e.g. 'payment' | 'withdrawal' | 'transfer'
  recentTransactions: Transaction[];    // historical transactions for this user
  accountCreatedAt: string;             // ISO timestamp
  lastTransactionAt: string | null;     // ISO timestamp or null if no prior tx
}

export interface AMLResult {
  flagged: boolean;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  triggeredRules: string[];
  recommendation: 'ALLOW' | 'REVIEW' | 'BLOCK';
}

// ─── FX helpers ───────────────────────────────────────────────────────────────

const FX_TO_GBP: Record<string, number> = {
  GBP: 1,
  EUR: 0.855,
  USD: 0.787,
};

/** Convert minor units in any currency to GBP pence */
function toGbpPence(amount: number, currency: string): number {
  const rate = FX_TO_GBP[currency.toUpperCase()] ?? 1;
  return Math.round(amount * rate);
}

// ─── Time helpers ─────────────────────────────────────────────────────────────

function msAgo(isoDate: string): number {
  return Date.now() - new Date(isoDate).getTime();
}

const MS_24H = 24 * 60 * 60 * 1000;
const MS_5MIN = 5 * 60 * 1000;
const MS_30D = 30 * 24 * 60 * 60 * 1000;

// ─── Individual rule checks ───────────────────────────────────────────────────

const GBP_PENCE = {
  TEN_K:  10_000_00, // £10,000 in pence
  THREE_K: 3_000_00, // £3,000 in pence
  NINE_K:  9_000_00, // £9,000 in pence (structuring threshold)
  ONE_K:   1_000_00, // £1,000 in pence
  TWO_K:   2_000_00, // £2,000 in pence
};

/**
 * Rule 1 — Large transaction: single tx ≥ £10,000 → HIGH
 */
function checkLargeTransaction(amountGbp: number): boolean {
  return amountGbp >= GBP_PENCE.TEN_K;
}

/**
 * Rule 2 — Structuring: 3+ transactions in 24h each under £3,000 but total ≥ £9,000 → HIGH
 * Includes the current transaction in the analysis.
 */
function checkStructuring(amountGbp: number, recentTransactions: Transaction[]): boolean {
  const last24h = recentTransactions.filter((t) => msAgo(t.createdAt) < MS_24H);
  const below3k = last24h.filter((t) => toGbpPence(t.amount, t.currency) < GBP_PENCE.THREE_K);

  // Include the current tx (also checked for < £3,000)
  if (amountGbp >= GBP_PENCE.THREE_K) return false; // current tx ≥ £3k → not structuring

  const allBelow3k = [...below3k, { amount: amountGbp, currency: 'GBP', createdAt: new Date().toISOString() }];
  if (allBelow3k.length < 3) return false;

  const total = allBelow3k.reduce((sum, t) => sum + toGbpPence(t.amount, t.currency), 0);
  return total >= GBP_PENCE.NINE_K;
}

/**
 * Rule 3 — Velocity: >10 transactions in 24h → MEDIUM
 * Counts existing transactions only (current not yet committed).
 */
function checkVelocity(recentTransactions: Transaction[]): boolean {
  const last24h = recentTransactions.filter((t) => msAgo(t.createdAt) < MS_24H);
  return last24h.length > 10;
}

/**
 * Rule 4 — Round numbers: exact round amount ≥ £1,000 (no pence remainder) → LOW
 */
function checkRoundNumber(amountGbp: number): boolean {
  if (amountGbp < GBP_PENCE.ONE_K) return false;
  return amountGbp % 100 === 0; // divisible by 100p = whole pounds, and divisible by £1
}

/**
 * Rule 5 — Dormant account spike: no transactions for 30+ days then amount ≥ £2,000 → MEDIUM
 */
function checkDormantSpike(amountGbp: number, lastTransactionAt: string | null): boolean {
  if (amountGbp < GBP_PENCE.TWO_K) return false;
  if (!lastTransactionAt) return false; // no prior tx at all — not "dormant then spiked"
  return msAgo(lastTransactionAt) >= MS_30D;
}

/**
 * Rule 6 — Rapid succession: 3+ transactions within 5 minutes → MEDIUM
 */
function checkRapidSuccession(recentTransactions: Transaction[]): boolean {
  const last5min = recentTransactions.filter((t) => msAgo(t.createdAt) < MS_5MIN);
  return last5min.length >= 3;
}

/**
 * Rule 7 — New account large tx: account <30 days old AND tx ≥ £3,000 → HIGH
 */
function checkNewAccountLargeTx(amountGbp: number, accountCreatedAt: string): boolean {
  if (amountGbp < GBP_PENCE.THREE_K) return false;
  return msAgo(accountCreatedAt) < MS_30D;
}

// ─── Risk level ordering ─────────────────────────────────────────────────────

const RISK_ORDER: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };

function maxRisk(a: 'LOW' | 'MEDIUM' | 'HIGH' | null, b: 'LOW' | 'MEDIUM' | 'HIGH'): 'LOW' | 'MEDIUM' | 'HIGH' {
  if (!a) return b;
  return RISK_ORDER[a] >= RISK_ORDER[b] ? a : b;
}

// ─── Main engine ─────────────────────────────────────────────────────────────

export function checkAML(context: AMLContext): AMLResult {
  const { amount, currency, recentTransactions, accountCreatedAt, lastTransactionAt } = context;
  const amountGbp = toGbpPence(amount, currency);

  const triggeredRules: string[] = [];
  let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | null = null;

  if (checkLargeTransaction(amountGbp)) {
    triggeredRules.push('LARGE_TRANSACTION');
    riskLevel = maxRisk(riskLevel, 'HIGH');
  }

  if (checkStructuring(amountGbp, recentTransactions)) {
    triggeredRules.push('STRUCTURING');
    riskLevel = maxRisk(riskLevel, 'HIGH');
  }

  if (checkVelocity(recentTransactions)) {
    triggeredRules.push('VELOCITY');
    riskLevel = maxRisk(riskLevel, 'MEDIUM');
  }

  if (checkRoundNumber(amountGbp)) {
    triggeredRules.push('ROUND_NUMBER');
    riskLevel = maxRisk(riskLevel, 'LOW');
  }

  if (checkDormantSpike(amountGbp, lastTransactionAt)) {
    triggeredRules.push('DORMANT_ACCOUNT_SPIKE');
    riskLevel = maxRisk(riskLevel, 'MEDIUM');
  }

  if (checkRapidSuccession(recentTransactions)) {
    triggeredRules.push('RAPID_SUCCESSION');
    riskLevel = maxRisk(riskLevel, 'MEDIUM');
  }

  if (checkNewAccountLargeTx(amountGbp, accountCreatedAt)) {
    triggeredRules.push('NEW_ACCOUNT_LARGE_TX');
    riskLevel = maxRisk(riskLevel, 'HIGH');
  }

  const flagged = triggeredRules.length > 0;

  let recommendation: 'ALLOW' | 'REVIEW' | 'BLOCK';
  if (riskLevel === 'HIGH') {
    recommendation = 'BLOCK';
  } else if (riskLevel === 'MEDIUM') {
    recommendation = 'REVIEW';
  } else {
    // LOW or null — allow (LOW is logged but not blocked)
    recommendation = 'ALLOW';
  }

  return { flagged, riskLevel, triggeredRules, recommendation };
}
