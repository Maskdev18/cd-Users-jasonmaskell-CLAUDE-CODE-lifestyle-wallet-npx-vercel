import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getPaymentBatchById } from '@/lib/business-db';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const session = await getBusinessSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const batch = await getPaymentBatchById(params.id);
  if (!batch) {
    return NextResponse.json({ error: 'Batch not found' }, { status: 404 });
  }
  if (batch.businessAccountId !== session.businessId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({ batch });
}
