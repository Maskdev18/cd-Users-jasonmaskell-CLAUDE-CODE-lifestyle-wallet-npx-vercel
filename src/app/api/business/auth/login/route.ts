import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getBusinessAccountByEmail } from '@/lib/business-db';
import { signBusinessToken, buildSessionCookie } from '@/lib/business-auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    const account = await getBusinessAccountByEmail(email);
    if (!account) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, account.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    if (account.status === 'suspended') {
      return NextResponse.json({ error: 'This account has been suspended. Please contact support.' }, { status: 403 });
    }
    if (account.status === 'closed') {
      return NextResponse.json({ error: 'This account is closed.' }, { status: 403 });
    }

    const token = await signBusinessToken({
      businessId: account.id,
      email: account.email,
      businessName: account.businessName,
      walletUserId: account.walletUserId,
    });

    const res = NextResponse.json({
      success: true,
      business: {
        id: account.id,
        businessName: account.businessName,
        email: account.email,
        businessType: account.businessType,
        status: account.status,
        walletUserId: account.walletUserId,
      },
    });
    res.headers.set('Set-Cookie', buildSessionCookie(token));
    return res;
  } catch (err) {
    console.error('[business/login]', err);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
