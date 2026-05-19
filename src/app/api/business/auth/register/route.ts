import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { getBusinessAccountByEmail, saveBusinessAccount } from '@/lib/business-db';
import { signBusinessToken, buildSessionCookie } from '@/lib/business-auth';
import { BusinessAccount } from '@/types/business';
import { createBusinessAffiliateProfile, recordBusinessReferral, isBusinessReferralCode } from '@/lib/business-affiliate';
import { getPendingBizReferralByWallet } from '@/lib/business-affiliate-db';
import { verifyCompanyNumber } from '@/lib/companies-house';
import { sendBusinessWelcomeEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      businessName,
      businessType,
      complianceTier,
      registrationNumber,
      vatNumber,
      companyNumber,
      taxCode,
      registeredAddress,
      email,
      password,
      phone,
      approvalPhoneNumber,
      address,
      walletUserId,
      referralCode,
    } = body;

    // Basic validation
    if (!businessName || !email || !password || !phone || !address || !complianceTier) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (!['sole_trader', 'sme', 'corporate'].includes(complianceTier)) {
      return NextResponse.json({ error: 'Invalid compliance tier' }, { status: 400 });
    }
    // Sole traders must link an existing personal wallet
    if (complianceTier === 'sole_trader' && !walletUserId) {
      return NextResponse.json({ error: 'A personal wallet account is required to open a Sole Trader account' }, { status: 400 });
    }
    // SME and corporate accounts must supply a verifiable company number
    if ((complianceTier === 'sme' || complianceTier === 'corporate') && !companyNumber) {
      return NextResponse.json({ error: 'A company number is required for SME and corporate accounts' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    const existing = await getBusinessAccountByEmail(email);
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    // Companies House verification for SME and corporate accounts (sole traders are exempt)
    if ((complianceTier === 'sme' || complianceTier === 'corporate') && companyNumber) {
      const chResult = await verifyCompanyNumber(companyNumber);
      if (!chResult.valid) {
        return NextResponse.json({ error: chResult.error ?? 'Invalid company number' }, { status: 400 });
      }
      // Optionally enrich: verifiedCompanyName = chResult.company?.company_name
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date().toISOString();

    const account: BusinessAccount = {
      id: `biz_${uuidv4()}`,
      walletUserId,
      businessName,
      businessType: businessType || (complianceTier === 'sole_trader' ? 'sole_trader' : 'limited_company'),
      complianceTier,
      registrationNumber: registrationNumber || undefined,
      vatNumber: vatNumber || undefined,
      companyNumber: companyNumber || undefined,
      taxCode: taxCode || undefined,
      registeredAddress: registeredAddress || undefined,
      email: email.toLowerCase(),
      passwordHash,
      phone,
      approvalPhoneNumber: approvalPhoneNumber || phone,
      address,
      status: 'active', // sandbox: immediately active
      kycStatus: 'verified', // sandbox: pre-verified
      ifAccountIds: {},
      notificationTokens: [],
      signatories: [],
      minApprovalsRequired: 1,
      whitelistEnabled: false,
      createdAt: now,
      updatedAt: now,
    };

    await saveBusinessAccount(account);

    // Auto-create business affiliate profile so every business gets their referral link immediately
    await createBusinessAffiliateProfile(account.id, account.businessName);

    // Resolve which BIZ- code to attribute: prefer one stored at personal signup
    // (the normal path), fall back to any code supplied directly in this request.
    const pendingRef = await getPendingBizReferralByWallet(walletUserId);
    const bizRefCode = (pendingRef?.bizAffiliateCode) ?? (referralCode && isBusinessReferralCode(referralCode) ? referralCode : null);
    if (bizRefCode) {
      await recordBusinessReferral({
        affiliateCode: bizRefCode,
        referredBusinessId: account.id,
        referredBusinessName: account.businessName,
        referredEmail: account.email,
      });
    }

    // Send business welcome email
    try {
      await sendBusinessWelcomeEmail(account.email, account.businessName);
    } catch (emailErr) {
      console.error('[business/register] sendBusinessWelcomeEmail failed:', emailErr);
    }

    const token = await signBusinessToken({
      businessId: account.id,
      email: account.email,
      businessName: account.businessName,
      walletUserId: account.walletUserId,
    });

    const res = NextResponse.json({
      success: true,
      business: {
        id: account.id,
        businessName: account.businessName,
        email: account.email,
        status: account.status,
        walletUserId: account.walletUserId,
      },
    });
    res.headers.set('Set-Cookie', buildSessionCookie(token));
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[business/register]', err);
    return NextResponse.json({ error: 'Registration failed', detail: msg }, { status: 500 });
  }
}
