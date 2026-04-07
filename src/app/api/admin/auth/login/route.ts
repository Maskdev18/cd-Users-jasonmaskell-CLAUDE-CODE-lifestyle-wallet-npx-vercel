import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAdminByEmail, appendAuditEntry } from '@/lib/admin-db';
import { signAdminToken, buildAdminSessionCookie } from '@/lib/admin-auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const user = await getAdminByEmail(email);
    if (!user || !user.active) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Update lastLoginAt
    const { saveAdminUser } = await import('@/lib/admin-db');
    await saveAdminUser({ ...user, lastLoginAt: new Date().toISOString() });

    const token = await signAdminToken({
      adminId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await appendAuditEntry({
      id: `audit-${Date.now()}`,
      adminId: user.id,
      adminEmail: user.email,
      action: 'LOGIN',
      ip: req.headers.get('x-forwarded-for') ?? undefined,
      ts: new Date().toISOString(),
    });

    const res = NextResponse.json({
      admin: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
    res.headers.set('Set-Cookie', buildAdminSessionCookie(token));
    return res;
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
