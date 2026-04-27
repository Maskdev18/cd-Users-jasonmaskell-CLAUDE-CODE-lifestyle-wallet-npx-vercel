import { NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById } from '@/lib/business-db';
import { getBusinessAffiliateProfile, saveBusinessAffiliateProfile } from '@/lib/business-affiliate-db';
import { createBusinessAffiliateProfile } from '@/lib/business-affiliate';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  let profile = await getBusinessAffiliateProfile(session.businessId);

  // Lazily create a profile if one doesn't exist yet (e.g. for accounts created before this feature)
  if (!profile) {
    const account = await getBusinessAccountById(session.businessId);
    if (!account) return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    profile = await createBusinessAffiliateProfile(session.businessId, account.businessName);
  }

  return NextResponse.json({ profile });
}
