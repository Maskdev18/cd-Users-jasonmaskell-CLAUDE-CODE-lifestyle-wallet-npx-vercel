/**
 * Age gate enforcement for POS terminals and payment flows.
 *
 * Businesses can enable an age verification requirement (18–25) at account level
 * or per POS terminal. The check uses the customer's KYC-verified date of birth
 * so that restrictions above 18 are correctly enforced even though the platform
 * minimum is 18+.
 *
 * Every check — pass or fail — is logged to `data/age-gate-log.json` so businesses
 * can audit who was refused entry and why.
 */

import { getWalletUserById } from '@/lib/db/file-adapter';
import { saveAgeGateAttempt } from '@/lib/pos-db';

export type AgeGateOutcome = 'passed' | 'failed_not_verified' | 'failed_too_young' | 'failed_dob_missing';

export interface AgeGateResult {
  passed: boolean;
  outcome: AgeGateOutcome;
  /** Customer age in years, present when DOB is known */
  customerAge?: number;
  /** The minimum age that was required */
  minimumAge: number;
  /** Human-readable message shown to the customer */
  message: string;
}

/**
 * Calculate age in whole years from an ISO date string.
 */
function calcAge(dob: string): number {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

/**
 * Check whether a wallet user meets the required minimum age.
 *
 * @param walletUserId  The customer's wallet ID
 * @param minimumAge    Minimum age in years (18–25)
 * @param context       Optional metadata logged with the attempt
 */
export async function checkAgeGate(
  walletUserId: string,
  minimumAge: number,
  context?: { businessId?: string; terminalId?: string; chargeId?: string },
): Promise<AgeGateResult> {
  const user = await getWalletUserById(walletUserId);

  let result: AgeGateResult;

  if (!user || user.kycStatus !== 'verified' || !user.ageVerified) {
    result = {
      passed: false,
      outcome: 'failed_not_verified',
      minimumAge,
      message: 'Age verification is required to use your wallet here. Please complete identity verification in the Lifestyle Money app before continuing.',
    };
  } else if (!user.dateOfBirth) {
    result = {
      passed: false,
      outcome: 'failed_dob_missing',
      minimumAge,
      message: 'Your date of birth could not be confirmed. Please contact Lifestyle Money support to resolve this.',
    };
  } else {
    const age = calcAge(user.dateOfBirth);
    if (age < minimumAge) {
      result = {
        passed: false,
        outcome: 'failed_too_young',
        customerAge: age,
        minimumAge,
        message: `You must be ${minimumAge} or over to use your wallet here.`,
      };
    } else {
      result = {
        passed: true,
        outcome: 'passed',
        customerAge: age,
        minimumAge,
        message: 'Age verified.',
      };
    }
  }

  // Log every attempt (fire-and-forget — never block the payment flow)
  saveAgeGateAttempt({
    id: `ag_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    walletUserId,
    businessId: context?.businessId ?? '',
    terminalId: context?.terminalId ?? null,
    chargeId: context?.chargeId ?? null,
    minimumAge,
    outcome: result.outcome,
    customerAge: result.customerAge ?? null,
    attemptedAt: new Date().toISOString(),
  }).catch((err) => console.warn('[age-gate/log]', err));

  return result;
}
