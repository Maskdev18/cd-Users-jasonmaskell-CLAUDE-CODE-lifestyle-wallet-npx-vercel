import { NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById } from '@/lib/business-db';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  return NextResponse.json({
    businessName: account.businessName,
    accountIds: account.ifAccountIds,
    currencies: Object.keys(account.ifAccountIds),
  });
}
