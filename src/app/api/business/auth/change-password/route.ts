import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById, saveBusinessAccount } from '@/lib/business-db';

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { currentPassword, newPassword } = await req.json();
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: 'Both current and new password are required' }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 });
  }

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const valid = await bcrypt.compare(currentPassword, account.passwordHash);
  if (!valid) return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 });

  account.passwordHash = await bcrypt.hash(newPassword, 12);
  account.updatedAt = new Date().toISOString();
  await saveBusinessAccount(account);

  return NextResponse.json({ ok: true });
}
