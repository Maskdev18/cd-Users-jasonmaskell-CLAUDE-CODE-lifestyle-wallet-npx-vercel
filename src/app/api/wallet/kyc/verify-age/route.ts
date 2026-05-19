/**
 * POST /api/wallet/kyc/verify-age
 * Handles age verification callback from SumSub
 *
 * SumSub integration:
 * - Production: SumSub sends webhook to this endpoint after applicant review
 * - Sandbox: accepts { sandbox: true, result: 'verified' | 'failed' }
 *
 * SumSub docs: https://docs.sumsub.com/reference/webhook-types
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { syncKycStatus } from '@/lib/hubspot';
import { createIFClient, createBothAccounts } from '@/lib/integrated-finance';
import { getWalletUserById, saveWalletUser } from '@/lib/db/file-adapter';
import { sendKYCApprovedEmail, sendKYCRejectedEmail } from '@/lib/email';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// ─── SumSub webhook signature verification ───────────────────────────────────
// In production, verify the X-App-Token header from SumSub
// async function verifySumSubSignature(req: NextRequest): Promise<boolean> {
//   const signature = req.headers.get('x-app-token')
//   return signature === process.env.SUMSUB_SECRET_KEY
// }

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // ── Sandbox mode ──────────────────────────────────────────────────────────
    if (body.sandbox === true) {
      const verified = body.result === 'verified';

      // Get session to find HubSpot contact
      const token = req.cookies.get('wallet_session')?.value;
      if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
      const { payload } = await jwtVerify(token, JWT_SECRET);

      // Persist KYC result + verified DOB to wallet user record
      const walletId = payload.walletId as string;
      const walletUser = await getWalletUserById(walletId);
      if (walletUser) {
        await saveWalletUser({
          ...walletUser,
          kycStatus: verified ? 'verified' : 'failed',
          ageVerified: verified,
          ageVerifiedDate: verified ? new Date().toISOString() : undefined,
          // dateOfBirth already set at kyc/submit; preserved here
        });
      }

      // Sync KYC result to HubSpot
      const hubspotContactId = '3851'; // Sandbox: replace with DB lookup
      await syncKycStatus(
        hubspotContactId,
        verified ? 'verified' : 'failed',
        `SANDBOX-${Date.now()}`,
        verified
      );

      // Send KYC result email
      const userEmail = payload.email as string;
      const userFirstName = (payload.firstName as string) ?? 'there';
      try {
        if (verified) {
          await sendKYCApprovedEmail(userEmail, userFirstName);
        } else {
          await sendKYCRejectedEmail(userEmail, userFirstName);
        }
      } catch (emailErr) {
        console.error('[kyc/verify-age] email failed:', emailErr);
      }

      // ── On approval: create Integrated Finance client + GBP/EUR accounts ──
      let ifClientId: string | undefined;
      let ifGbpAccountId: string | undefined;
      let ifEurAccountId: string | undefined;

      if (verified) {
        try {
          // TODO: fetch real user details from DB using payload.walletId
          const ifClient = await createIFClient({
            walletId:    payload.walletId as string,
            email:       payload.email as string,
            firstName:   payload.firstName as string,
            lastName:    payload.lastName as string,
            dateOfBirth: '1990-01-01',  // Replace with DB value
            phone:       '+447000000000', // Replace with DB value
            address: {
              line1:    '123 Test Street',
              city:     'London',
              postcode: 'SW1A 1AA',
              country:  'GB',
            },
          });

          ifClientId = ifClient.id;

          // Create one GBP account and one EUR account simultaneously
          const accounts = await createBothAccounts(ifClient.id);
          ifGbpAccountId = accounts.gbp.id;
          ifEurAccountId = accounts.eur.id;

          // TODO: Save ifClientId, ifGbpAccountId, ifEurAccountId to your DB
          console.log('[KYC] IF accounts created:', { ifClientId, ifGbpAccountId, ifEurAccountId });
        } catch (ifErr) {
          // Don't fail KYC if IF account creation fails — retry via webhook
          console.error('[KYC] IF account creation failed (will retry):', ifErr);
        }
      }

      return NextResponse.json({
        success:         true,
        kycStatus:       verified ? 'verified' : 'failed',
        ageVerified:     verified,
        hubspotSynced:   true,
        ifClientId,
        ifGbpAccountId,
        ifEurAccountId,
      });
    }

    // ── Production: SumSub webhook ────────────────────────────────────────────
    // SumSub sends: { type, applicantId, inspectionId, correlationId, externalUserId, reviewResult }
    const { type, applicantId, externalUserId, reviewResult } = body;

    if (type === 'applicantReviewed') {
      const approved = reviewResult?.reviewAnswer === 'GREEN';

      // externalUserId is the walletId we passed to SumSub on SDK init
      // TODO: Look up HubSpot contactId from walletId in your database
      // const contact = await db.walletUsers.findByWalletId(externalUserId)

      // Sync to HubSpot
      // await syncKycStatus(contact.hubspotContactId, approved ? 'verified' : 'failed', applicantId, approved)

      console.log('[SumSub webhook]', { type, applicantId, externalUserId, approved });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true, ignored: true });
  } catch (err) {
    console.error('[kyc/verify-age]', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
