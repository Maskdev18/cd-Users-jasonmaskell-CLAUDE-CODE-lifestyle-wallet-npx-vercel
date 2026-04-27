import { NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessCommissions } from '@/lib/business-affiliate-db';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const commissions = await getBusinessCommissions(session.businessId);
  return NextResponse.json({ commissions });
}
