import { NextResponse } from 'next/server';
import { getAdminSession, clearAdminSessionCookie } from '@/lib/admin-auth';
import { appendAuditEntry } from '@/lib/admin-db';

export async function POST() {
  const session = await getAdminSession();

  if (session) {
    await appendAuditEntry({
      id: `audit-${Date.now()}`,
      adminId: session.adminId,
      adminEmail: session.email,
      action: 'LOGOUT',
      ts: new Date().toISOString(),
    });
  }

  const res = NextResponse.json({ ok: true });
  res.headers.set('Set-Cookie', clearAdminSessionCookie());
  return res;
}
