import { NextRequest, NextResponse } from 'next/server';
import { getAffiliateProfileByCode } from '@/lib/affiliate-db';
import { getBusinessAffiliateProfileByCode } from '@/lib/business-affiliate-db';
import { isBusinessReferralCode } from '@/lib/business-affiliate';

// GET /api/affiliate/ref-info?code=XXX
// Returns the display name for any referral code — used on signup pages to
// show "Referred by [Name/Business]" without exposing raw user data.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (!code) return NextResponse.json({ error: 'code required' }, { status: 400 });

  if (isBusinessReferralCode(code)) {
    const profile = await getBusinessAffiliateProfileByCode(code);
    if (!profile) return NextResponse.json({ found: false });
    return NextResponse.json({ found: true, type: 'business', displayName: profile.businessName });
  }

  const profile = await getAffiliateProfileByCode(code);
  if (!profile) return NextResponse.json({ found: false });
  // Personal: return type only — we don't expose the referrer's real name for privacy
  return NextResponse.json({ found: true, type: 'personal', displayName: null });
}
