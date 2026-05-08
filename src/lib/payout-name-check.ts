/**
 * Bank payout name-match enforcement.
 *
 * Policy: withdrawals / payouts to an external bank account are only permitted
 * when the beneficiary name supplied by the user matches the name the Lifestyle
 * Money account is registered under. This reduces the risk of the platform being
 * used to redirect funds to a third party — a common vector in financial
 * exploitation and human-trafficking cases.
 *
 * Matching is case-insensitive and strips common legal suffixes (Ltd, Limited,
 * LLC, etc.) so that minor formatting differences do not block legitimate payouts.
 * In production, the account holder name should come from KYC-verified data.
 */

const LEGAL_SUFFIXES = /\s+(limited|ltd\.?|llc|plc|inc\.?|corp\.?|llp|lp)\s*$/i;

export function normalisePayoutName(raw: string): string {
  return raw
    .replace(LEGAL_SUFFIXES, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function payoutNameMatches(beneficiaryName: string, accountName: string): boolean {
  return normalisePayoutName(beneficiaryName) === normalisePayoutName(accountName);
}

export const PAYOUT_NAME_MISMATCH_ERROR =
  'Withdrawals and payouts to a bank account must be made to an account registered in the same name as your Lifestyle Money account. Please check the beneficiary name and try again.';
