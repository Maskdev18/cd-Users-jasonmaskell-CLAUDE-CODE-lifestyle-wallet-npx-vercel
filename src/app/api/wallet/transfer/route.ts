/**
 * POST /api/wallet/transfer
 * Initiates an outgoing payment via Integrated Finance
 * Earns loyalty points on completion — syncs to HubSpot
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { v4 as uuidv4 } from 'uuid';
import { createOutgoingTransfer } from '@/lib/integrated-finance';
import { syncTransactionToHubSpot } from '@/lib/hubspot';
import { calculatePointsEarned, applyEarnedPoints } from '@/lib/loyalty';
import { recordCommissionIfReferred } from '@/lib/affiliate';
import { recordBusinessCommissionFromPersonalWallet } from '@/lib/business-affiliate';
import { payoutNameMatches, PAYOUT_NAME_MISMATCH_ERROR } from '@/lib/payout-name-check';
import { checkAML } from '@/lib/aml';
import { getWalletUserById } from '@/lib/db/file-adapter';
import { pushTransactionAlert } from '@/lib/push';
import type { Transaction as AMLTransaction } from '@/lib/aml';
import type { Currency } from '@/types/wallet';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const {
      accountId,             // IF account ID (GBP or EUR)
      amount,                // Minor units
      currency,
      description,
      beneficiaryAccountId,
      beneficiaryBankAccountId,
      beneficiaryName,       // Required when paying out to an external bank account
    } = await req.json();

    if (!accountId || !amount || !currency) {
      return NextResponse.json({ error: 'accountId, amount and currency required' }, { status: 400 });
    }

    if (amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than zero' }, { status: 400 });
    }

    // Bank payout name-match check (anti-trafficking policy)
    if (beneficiaryBankAccountId) {
      if (!beneficiaryName?.trim()) {
        return NextResponse.json({ error: 'Beneficiary name is required for bank payouts' }, { status: 400 });
      }
      // TODO (production): replace mockAccountHolderName with KYC-verified full name
      // fetched from the database using walletId.
      const mockAccountHolderName = 'Account Holder'; // replaced by DB lookup at production
      if (!payoutNameMatches(beneficiaryName, mockAccountHolderName)) {
        return NextResponse.json({ error: PAYOUT_NAME_MISMATCH_ERROR }, { status: 403 });
      }
    }

    // ── AML check ────────────────────────────────────────────────────────────
    const dbUser = await getWalletUserById(walletId);
    const recentTransactions: AMLTransaction[] =
      (dbUser as unknown as { transactions?: AMLTransaction[] })?.transactions ?? [];

    const amlResult = checkAML({
      userId: walletId,
      amount,
      currency,
      transactionType: 'payment',
      recentTransactions,
      accountCreatedAt: dbUser?.walletCreatedDate ?? new Date().toISOString(),
      lastTransactionAt: dbUser?.lastTransactionDate ?? null,
    });

    if (amlResult.recommendation === 'BLOCK') {
      console.warn('[wallet/transfer] AML BLOCK', { walletId, amount, currency, rules: amlResult.triggeredRules });
      return NextResponse.json(
        { error: 'Transaction blocked by compliance rules', aml: amlResult },
        { status: 403 }
      );
    }

    if (amlResult.recommendation === 'REVIEW') {
      // TODO (production): push to compliance review queue before allowing through
      console.warn('[wallet/transfer] AML REVIEW — flagged but allowed in sandbox', {
        walletId,
        amount,
        currency,
        rules: amlResult.triggeredRules,
      });
    }
    // ─────────────────────────────────────────────────────────────────────────

    const reference = `LM-${uuidv4().slice(0, 8).toUpperCase()}`;

    // Initiate transfer via Integrated Finance
    const transfer = await createOutgoingTransfer({
      accountId,
      amount,
      currency:                currency as Currency,
      description:             description || 'lifestyle.money payment',
      reference,
      beneficiaryAccountId,
      beneficiaryBankAccountId,
    });

    // TODO: Fetch real user from DB using session walletId
    // For sandbox: use mock values
    const mockCurrentPoints       = 3500;
    const mockLifetimePoints      = 3500;
    const mockCurrentTier         = 'bronze' as const;
    const mockHubSpotContactId    = '3851';
    const mockGbpBalance          = 15000 - (currency === 'GBP' ? amount : 0);
    const mockEurBalance          = 8500  - (currency === 'EUR' ? amount : 0);
    const mockTotalSpent          = 35000 + amount;

    // Calculate loyalty points earned
    const pointsEarned = calculatePointsEarned(amount, currency as Currency, mockCurrentTier);
    const { newPoints, newLifetimePoints, newTier, tierChanged } = applyEarnedPoints(
      mockCurrentPoints,
      mockLifetimePoints,
      mockCurrentTier,
      pointsEarned
    );

    // Sync updated wallet state to HubSpot
    await syncTransactionToHubSpot(
      mockHubSpotContactId,
      {
        id:          transfer.id,
        walletUserId: 'sandbox',
        type:        'payment',
        status:      'completed',
        currency:    currency as Currency,
        amount,
        description: description || 'lifestyle.money payment',
        reference,
        loyaltyPointsEarned: pointsEarned,
        createdAt:   new Date().toISOString(),
      },
      { gbp: mockGbpBalance, eur: mockEurBalance, totalSpent: mockTotalSpent },
      newPoints,
      newTier
    );

    // Push transaction alerts (fire-and-forget)
    const amountFormatted = (amount / 100).toFixed(2);
    pushTransactionAlert(walletId, {
      type: 'debit',
      amount: amountFormatted,
      currency,
      description: description || 'lifestyle.money payment',
    }).catch((err) => console.warn('[push/transfer] sender alert failed:', err));

    // Recipient push: if beneficiaryAccountId resolves to a known wallet user,
    // send a credit alert. We attempt to find the recipient by their IF account ID.
    if (beneficiaryAccountId) {
      (async () => {
        try {
          const { getWalletUsers } = await import('@/lib/db/file-adapter');
          const allUsers = await getWalletUsers();
          const recipient = allUsers.find(
            (u) =>
              (u as unknown as { gbpAccountId?: string; eurAccountId?: string })
                .gbpAccountId === beneficiaryAccountId ||
              (u as unknown as { gbpAccountId?: string; eurAccountId?: string })
                .eurAccountId === beneficiaryAccountId
          );
          if (recipient) {
            await pushTransactionAlert(recipient.id, {
              type: 'credit',
              amount: amountFormatted,
              currency,
              description: description || 'lifestyle.money payment',
            });
          }
        } catch (err) {
          console.warn('[push/transfer] recipient alert failed:', err);
        }
      })();
    }

    // Fire-and-forget: credit personal affiliate who referred this user (if any)
    recordCommissionIfReferred({
      referredWalletUserId: walletId,
      transactionId: transfer.id,
      amountMinorUnits: amount,
      currency,
    }).catch((err) => console.warn('[affiliate/commission]', err));

    // Fire-and-forget: also credit the business that referred this user via a BIZ- link (if any)
    recordBusinessCommissionFromPersonalWallet({
      walletUserId: walletId,
      transactionId: transfer.id,
      amountMinorUnits: amount,
      currency,
    }).catch((err) => console.warn('[biz-affiliate/commission]', err));

    return NextResponse.json({
      success:       true,
      transferId:    transfer.id,
      reference,
      status:        transfer.status,
      pointsEarned,
      newPoints,
      tierChanged,
      newTier:       tierChanged ? newTier : undefined,
    });
  } catch (err) {
    console.error('[wallet/transfer]', err);
    return NextResponse.json({ error: 'Transfer failed' }, { status: 500 });
  }
}
