/**
 * GET /api/affiliate/profile
 * Returns the authenticated wallet user's affiliate profile (code, link, earnings, referral count).
 */

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getAffiliateProfile } from '@/lib/affiliate-db';
import { createAffiliateProfile } from '@/lib/affiliate';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('wallet_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const walletId = payload.walletId as string;

    // Try to load profile — wrap in try/catch in case storage (Redis/file) throws
    let profile;
    try {
      profile = await getAffiliateProfile(walletId);
    } catch {
      // Storage read failed — will fall through to create/ephemeral below
    }

    if (!profile) {
      try {
        profile = await createAffiliateProfile(walletId);
      } catch (err) {
        console.warn('[affiliate/profile] storage error, returning ephemeral profile:', err);
      }
    }

    // Final fallback — always return something so the UI renders
    if (!profile) {
      const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = Array.from({ length: 8 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('');
      const base = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://lifestyle.money';
      profile = {
        walletUserId: walletId,
        affiliateCode: code,
        affiliateLink: `${base}/register?ref=${code}`,
        createdAt: new Date().toISOString(),
        totalReferrals: 0,
        totalEarnedMinorUnits: 0,
        pendingMinorUnits: 0,
        paidMinorUnits: 0,
      };
    }

    return NextResponse.json({ success: true, profile });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch affiliate profile' }, { status: 500 });
  }
}
