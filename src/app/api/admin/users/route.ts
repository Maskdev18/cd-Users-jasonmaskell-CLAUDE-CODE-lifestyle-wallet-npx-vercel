import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAdminSession } from '@/lib/admin-auth';
import { getAdminUsers, saveAdminUser } from '@/lib/admin-db';
import { ROLE_PERMISSIONS } from '@/types/admin';
import type { AdminRole } from '@/types/admin';

const VALID_ROLES: AdminRole[] = ['SUPER_ADMIN', 'FINANCE', 'COMPLIANCE', 'OPERATIONS', 'SUPPORT'];

// GET — list all admin users (SUPER_ADMIN only)
export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  if (ROLE_PERMISSIONS[session.role].admin_users === 'none') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const users = await getAdminUsers();
  // Never return password hashes
  return NextResponse.json({
    users: users.map(({ passwordHash: _, ...u }) => u),
  });
}

// POST — create a new admin user (SUPER_ADMIN only)
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  if (ROLE_PERMISSIONS[session.role].admin_users !== 'write') {
    return NextResponse.json({ error: 'Forbidden — Super Admin only' }, { status: 403 });
  }

  const { name, email, password, role } = await req.json();

  if (!name || !email || !password || !role) {
    return NextResponse.json({ error: 'name, email, password and role are required' }, { status: 400 });
  }
  if (!VALID_ROLES.includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
  }

  const existing = await import('@/lib/admin-db').then(m => m.getAdminByEmail(email));
  if (existing) {
    return NextResponse.json({ error: 'An admin with that email already exists' }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const id = `admin-${Date.now()}`;

  await saveAdminUser({
    id,
    email: email.toLowerCase().trim(),
    passwordHash,
    name: name.trim(),
    role,
    active: true,
    createdAt: new Date().toISOString(),
    createdBy: session.adminId,
  });

  await import('@/lib/admin-db').then(m => m.appendAuditEntry({
    id: `audit-${Date.now()}`,
    adminId: session.adminId,
    adminEmail: session.email,
    action: 'CREATE_ADMIN_USER',
    detail: `Created ${role} account for ${email}`,
    ts: new Date().toISOString(),
  }));

  return NextResponse.json({ ok: true, id });
}
