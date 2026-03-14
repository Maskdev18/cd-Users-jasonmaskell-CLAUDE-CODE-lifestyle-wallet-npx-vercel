/**
 * POST /api/wallet/login
 */

import { NextRequest, NextResponse } from 'next/server';
import { SignJWT } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    // TODO: Look up user from your database and verify bcrypt hash
    // const user = await db.users.findByEmail(email)
    // const valid = await bcrypt.compare(password, user.passwordHash)
    // For sandbox, we accept any valid-looking credentials:

    const sandboxUser = {
      walletId: 'sandbox-wallet-001',
      email,
      firstName: 'Test',
      lastName: 'User',
    };

    const token = await new SignJWT(sandboxUser)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(JWT_SECRET);

    const response = NextResponse.json({ success: true });
    response.cookies.set('wallet_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[login]', err);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
