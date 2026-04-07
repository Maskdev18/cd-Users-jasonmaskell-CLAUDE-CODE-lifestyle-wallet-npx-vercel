import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import { getAdminById, saveAdminUser, appendAuditEntry } from '@/lib/admin-db';
import { ROLE_PERMISSIONS } from '@/types/admin';

// PATCH — toggle active status
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  if (ROLE_PERMISSIONS[session.role].admin_users !== 'write') {
    return NextResponse.json({ error: 'Forbidden — Super Admin only' }, { status: 403 });
  }
  if (params.id === session.adminId) {
    return NextResponse.json({ error: 'You cannot deactivate your own account' }, { status: 400 });
  }

  const user = await getAdminById(params.id);
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const { active } = await req.json();
  await saveAdminUser({ ...user, active });

  await appendAuditEntry({
    id: `audit-${Date.now()}`,
    adminId: session.adminId,
    adminEmail: session.email,
    action: active ? 'ACTIVATE_ADMIN_USER' : 'DEACTIVATE_ADMIN_USER',
    detail: `${active ? 'Activated' : 'Deactivated'} account for ${user.email}`,
    ts: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true });
}
