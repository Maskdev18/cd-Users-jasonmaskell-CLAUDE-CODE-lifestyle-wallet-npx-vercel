import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { AdminSession } from '@/types/admin';

const SECRET = new TextEncoder().encode(
  process.env.ADMIN_JWT_SECRET || 'lifestyle-admin-jwt-secret-CHANGE-IN-PROD',
);

const COOKIE = 'admin_session';
const EXPIRY = '12h';

export async function signAdminToken(payload: AdminSession): Promise<string> {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(SECRET);
}

export async function verifyAdminToken(token: string): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as AdminSession;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}

export function buildAdminSessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE}=${token}; HttpOnly; Path=/; Max-Age=${12 * 3600}; SameSite=Lax${secure}`;
}

export function clearAdminSessionCookie(): string {
  return `${COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`;
}
