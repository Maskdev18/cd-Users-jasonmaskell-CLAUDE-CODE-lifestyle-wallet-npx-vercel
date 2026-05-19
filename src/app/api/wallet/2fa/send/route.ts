/**
 * POST /api/wallet/2fa/send
 * Sends an OTP to the given phone number for 2FA.
 *
 * Requires wallet JWT auth (wallet_session cookie).
 * Body: { phone: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { generateOTP, storeOTP } from '@/lib/otp-store';
import { sendOTP } from '@/lib/sms';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// In-memory last-sent tracker for rate limiting (phone:userId → timestamp)
// TODO (production): replace with Redis
const lastSent = new Map<string, number>();

const OTP_TTL_MINUTES = 10;
const RATE_LIMIT_SECONDS = 60;

// E.164 phone validation: starts with +, followed by 7–15 digits
function isE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    const body = await req.json();
    const { phone } = body as { phone?: string };

    if (!phone) {
      return NextResponse.json({ error: 'phone is required' }, { status: 400 });
    }

    if (!isE164(phone)) {
      return NextResponse.json(
        { error: 'phone must be in E.164 format (e.g. +441234567890)' },
        { status: 400 }
      );
    }

    // Rate limit: one OTP per userId per 60 seconds
    const rateLimitKey = `${walletId}:${phone}`;
    const lastSentAt = lastSent.get(rateLimitKey);
    if (lastSentAt && Date.now() - lastSentAt < RATE_LIMIT_SECONDS * 1000) {
      const retryAfter = Math.ceil((RATE_LIMIT_SECONDS * 1000 - (Date.now() - lastSentAt)) / 1000);
      return NextResponse.json(
        { error: `Please wait ${retryAfter}s before requesting another OTP` },
        { status: 429 }
      );
    }

    const otp = generateOTP();
    storeOTP(phone, otp, walletId, '2fa', OTP_TTL_MINUTES);
    lastSent.set(rateLimitKey, Date.now());

    await sendOTP(phone, otp, OTP_TTL_MINUTES);

    return NextResponse.json({
      success: true,
      message: 'OTP sent',
      expiresMinutes: OTP_TTL_MINUTES,
    });
  } catch (err) {
    console.error('[2fa/send]', err);
    return NextResponse.json({ error: 'Failed to send OTP' }, { status: 500 });
  }
}
