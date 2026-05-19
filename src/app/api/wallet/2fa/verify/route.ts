/**
 * POST /api/wallet/2fa/verify
 * Verifies an OTP for 2FA.
 *
 * Requires wallet JWT auth (wallet_session cookie).
 * Body: { phone: string, otp: string, purpose?: 'login' | '2fa' | 'phone_verify' }
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { verifyOTP } from '@/lib/otp-store';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    await jwtVerify(token, JWT_SECRET);

    const body = await req.json();
    const { phone, otp, purpose = '2fa' } = body as {
      phone?: string;
      otp?: string;
      purpose?: 'login' | '2fa' | 'phone_verify';
    };

    if (!phone || !otp) {
      return NextResponse.json({ error: 'phone and otp are required' }, { status: 400 });
    }

    const result = verifyOTP(phone, otp, purpose);

    if (!result.valid) {
      return NextResponse.json({ verified: false, error: result.error });
    }

    return NextResponse.json({ verified: true });
  } catch (err) {
    console.error('[2fa/verify]', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
