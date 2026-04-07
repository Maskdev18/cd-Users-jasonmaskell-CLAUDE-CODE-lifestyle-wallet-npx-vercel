import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getPaymentBatchesByBusiness } from '@/lib/business-db';

export async function GET(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const status = searchParams.get('status');

  let batches = await getPaymentBatchesByBusiness(session.businessId);

  if (status) {
    batches = batches.filter((b) => b.status === status);
  }

  const total = batches.length;
  const start = (page - 1) * limit;
  const paginated = batches.slice(start, start + limit).map((b) => ({
    id: b.id,
    fileName: b.fileName,
    status: b.status,
    totalPayments: b.totalPayments,
    validPayments: b.validPayments,
    totalAmount: b.totalAmount,
    currency: b.currency,
    successCount: b.successCount,
    failCount: b.failCount,
    createdAt: b.createdAt,
    completedAt: b.completedAt,
  }));

  return NextResponse.json({ batches: paginated, total, page, limit });
}
