/**
 * POST /api/wallet/register
 * Creates a new wallet user, syncs to HubSpot
 */

import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import { syncWalletRegistration, createOnboardingDeal } from '@/lib/hubspot';
import { createAffiliateProfile, recordReferral } from '@/lib/affiliate';
import { savePendingBizReferral } from '@/lib/business-affiliate-db';
import { sendWelcomeEmail } from '@/lib/email';
import type { WalletUser } from '@/types/wallet';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, firstName, lastName, phone, country, preferredCurrency, marketingOptIn, referralCode } = body;

    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    // Hash password (in production store in your DB)
    const passwordHash = await bcrypt.hash(password, 12);

    // Build wallet user
    const walletId = uuidv4();
    const now = new Date().toISOString();

    const user: WalletUser = {
      id: walletId,
      hubspotContactId: '',          // Filled after HubSpot sync
      email,
      firstName,
      lastName,
      phone: phone || '',
      country: country || 'GB',
      walletStatus: 'pending_kyc',
      walletCreatedDate: now,
      kycStatus: 'not_started',
      ageVerified: false,
      gbpBalance: 0,
      eurBalance: 0,
      preferredCurrency: preferredCurrency || 'GBP',
      totalDeposited: 0,
      totalSpent: 0,
      loyaltyPoints: 0,
      loyaltyPointsLifetime: 0,
      loyaltyTier: 'bronze',
      nftTicketCount: 0,
      cryptoEnabled: false,
      marketingOptIn: marketingOptIn ?? false,
      marketingOptInDate: marketingOptIn ? now : undefined,
      walletAppVersion: '0.1.0',
    };

    // Sync to HubSpot CRM
    await syncWalletRegistration(user);

    // Create onboarding deal in HubSpot pipeline
    // (contactId would come from HubSpot response in production)
    // await createOnboardingDeal(hubspotContactId, user);

    // Auto-create affiliate profile so every user gets their referral link immediately
    await createAffiliateProfile(walletId);

    if (referralCode) {
      if (referralCode.startsWith('BIZ-')) {
        // Store the BIZ- code against this wallet user so it can be attributed
        // when they later create a business account.
        await savePendingBizReferral(walletId, referralCode);
      } else {
        await recordReferral({
          affiliateCode: referralCode,
          referredWalletUserId: walletId,
          referredEmail: email,
        });
      }
    }

    // Send welcome email
    try {
      await sendWelcomeEmail(email, firstName);
    } catch (emailErr) {
      console.error('[register] sendWelcomeEmail failed:', emailErr);
    }

    // Issue JWT session token
    const token = await new SignJWT({
      walletId,
      email,
      firstName,
      lastName,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(JWT_SECRET);

    const response = NextResponse.json(
      { success: true, message: 'Wallet created', walletId },
      { status: 201 }
    );

    response.cookies.set('wallet_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[register]', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
