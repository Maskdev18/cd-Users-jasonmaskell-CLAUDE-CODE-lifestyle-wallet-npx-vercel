import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const SECRET = new TextEncoder().encode(
  process.env.BUSINESS_JWT_SECRET || process.env.JWT_SECRET || 'lifestyle-business-jwt-secret-dev',
);

const COOKIE = 'business_session';
const EXPIRY = '8h';

export interface BusinessSession {
  businessId: string;
  email: string;
  businessName: string;
  walletUserId: string;
}

export async function signBusinessToken(payload: BusinessSession): Promise<string> {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(SECRET);
}

export async function verifyBusinessToken(token: string): Promise<BusinessSession | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as BusinessSession;
  } catch {
    return null;
  }
}

export async function getBusinessSession(): Promise<BusinessSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (!token) return null;
  return verifyBusinessToken(token);
}

export function buildSessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE}=${token}; HttpOnly; Path=/; Max-Age=${8 * 3600}; SameSite=Lax${secure}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`;
}
