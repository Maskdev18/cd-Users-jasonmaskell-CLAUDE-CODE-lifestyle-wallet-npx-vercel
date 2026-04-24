import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { deleteWhitelistedPayee } from '@/lib/business-db';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const deleted = await deleteWhitelistedPayee(params.id, session.businessId);
  if (!deleted) return NextResponse.json({ error: 'Payee not found' }, { status: 404 });

  return NextResponse.json({ success: true });
}
