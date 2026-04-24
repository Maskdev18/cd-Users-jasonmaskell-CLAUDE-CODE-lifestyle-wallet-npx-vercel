import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { revokePOSApiKey } from '@/lib/pos-db';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { id } = await params;
  const revoked = await revokePOSApiKey(id, session.businessId);
  if (!revoked) return NextResponse.json({ error: 'Key not found' }, { status: 404 });

  return NextResponse.json({ ok: true });
}
