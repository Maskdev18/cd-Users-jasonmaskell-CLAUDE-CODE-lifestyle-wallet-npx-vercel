/**
 * POST /api/wallet/kyc/submit
 * Saves identity details and creates a SumSub applicant
 *
 * SumSub SDK flow:
 * 1. This endpoint creates applicant + generates access token
 * 2. Frontend loads SumSub WebSDK with that token
 * 3. User completes verification in SumSub UI
 * 4. SumSub webhook hits /api/wallet/kyc/verify-age with result
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getWalletUserById, saveWalletUser } from '@/lib/db/file-adapter';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const SUMSUB_APP_TOKEN = process.env.SUMSUB_APP_TOKEN;
const SUMSUB_SECRET_KEY = process.env.SUMSUB_SECRET_KEY;
const SUMSUB_BASE_URL = 'https://api.sumsub.com';

// ─── SumSub HMAC signature ────────────────────────────────────────────────────
// SumSub requires HMAC-SHA256 signed requests
// Full implementation: https://docs.sumsub.com/reference/request-signing
async function createSumSubApplicant(walletId: string, email: string, _details: Record<string, string>) {
  // Sandbox: return a mock applicant ID
  if (!SUMSUB_APP_TOKEN || !SUMSUB_SECRET_KEY) {
    return { applicantId: `sandbox-applicant-${walletId}`, accessToken: 'sandbox-token' };
  }

  // Production: Create applicant via SumSub API
  // See: https://docs.sumsub.com/reference/create-applicant
  const applicantPayload = {
    externalUserId: walletId,
    email,
    requiredIdDocs: {
      docSets: [
        { idDocSetType: 'IDENTITY', types: ['PASSPORT', 'DRIVERS', 'ID_CARD'] },
        { idDocSetType: 'SELFIE', types: ['SELFIE'] },
      ],
    },
  };

  // TODO: Implement SumSub HMAC signing and POST to /resources/applicants
  console.log('[SumSub] Would create applicant:', applicantPayload);

  return { applicantId: `applicant-${Date.now()}`, accessToken: 'pending' };
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { payload } = await jwtVerify(token, JWT_SECRET);

    const details = await req.json();
    const { dateOfBirth, phone, addressLine1, city, postcode } = details;

    if (!dateOfBirth || !phone || !addressLine1 || !city || !postcode) {
      return NextResponse.json({ error: 'All fields required' }, { status: 400 });
    }

    // Age check (must be 18+)
    const dob = new Date(dateOfBirth);
    const eighteenYearsAgo = new Date();
    eighteenYearsAgo.setFullYear(eighteenYearsAgo.getFullYear() - 18);
    if (dob > eighteenYearsAgo) {
      return NextResponse.json({ error: 'You must be 18 or over to open a wallet' }, { status: 400 });
    }

    // Create SumSub applicant
    const { applicantId, accessToken } = await createSumSubApplicant(
      payload.walletId as string,
      payload.email as string,
      details
    );

    // Persist DOB and KYC state to wallet user record
    const walletId = payload.walletId as string;
    const existing = await getWalletUserById(walletId);
    if (existing) {
      await saveWalletUser({
        ...existing,
        dateOfBirth,
        phone,
        kycStatus: 'in_progress',
        kycProviderRef: applicantId,
      });
    }
    // If user record not yet in DB (sandbox), it will be created on verification webhook

    return NextResponse.json({
      success: true,
      sumSubApplicantId: applicantId,
      sumSubAccessToken: accessToken,
      // Frontend uses sumSubAccessToken to init the SumSub WebSDK
    });
  } catch (err) {
    console.error('[kyc/submit]', err);
    return NextResponse.json({ error: 'Submission failed' }, { status: 500 });
  }
}
