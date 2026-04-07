import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import { getAdminById } from '@/lib/admin-db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const user = await getAdminById(session.adminId);
  if (!user || !user.active) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  return NextResponse.json({
    admin: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
}
