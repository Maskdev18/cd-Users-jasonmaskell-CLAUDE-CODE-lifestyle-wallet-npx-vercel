import { NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getAgeGateAttempts } from '@/lib/pos-db';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const attempts = await getAgeGateAttempts(session.businessId);
  return NextResponse.json({ attempts });
}
