/**
 * One-time setup endpoint — creates the first SUPER_ADMIN account.
 * Disabled once any admin user exists.
 * Access with: POST /api/admin/seed  { name, email, password }
 *
 * In production, protect this route with ADMIN_SEED_SECRET env var.
 */
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { adminUsersExist, saveAdminUser } from '@/lib/admin-db';

export async function POST(req: NextRequest) {
  // Optional secret guard for production
  const seedSecret = process.env.ADMIN_SEED_SECRET;
  if (seedSecret) {
    const provided = req.headers.get('x-seed-secret');
    if (provided !== seedSecret) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  if (await adminUsersExist()) {
    return NextResponse.json(
      { error: 'Admin users already exist. Use the admin panel to add more.' },
      { status: 409 },
    );
  }

  const { name, email, password } = await req.json();
  if (!name || !email || !password) {
    return NextResponse.json({ error: 'name, email and password are required' }, { status: 400 });
  }
  if (password.length < 12) {
    return NextResponse.json(
      { error: 'Password must be at least 12 characters' },
      { status: 400 },
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const id = `admin-${Date.now()}`;

  await saveAdminUser({
    id,
    email: email.toLowerCase().trim(),
    passwordHash,
    name: name.trim(),
    role: 'SUPER_ADMIN',
    active: true,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true, id, message: 'Super admin created successfully.' });
}
