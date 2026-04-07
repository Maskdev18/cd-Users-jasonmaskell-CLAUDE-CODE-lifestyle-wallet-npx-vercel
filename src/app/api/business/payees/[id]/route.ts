import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getSavedPayeeById, deletePayee, savePayee } from '@/lib/business-db';

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const payee = await getSavedPayeeById(params.id);
  if (!payee) return NextResponse.json({ error: 'Payee not found' }, { status: 404 });
  if (payee.businessAccountId !== session.businessId)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  await deletePayee(params.id);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const payee = await getSavedPayeeById(params.id);
  if (!payee) return NextResponse.json({ error: 'Payee not found' }, { status: 404 });
  if (payee.businessAccountId !== session.businessId)
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const updated = { ...payee, ...body, id: payee.id, businessAccountId: payee.businessAccountId, updatedAt: new Date().toISOString() };
  await savePayee(updated);
  return NextResponse.json({ payee: updated });
}
