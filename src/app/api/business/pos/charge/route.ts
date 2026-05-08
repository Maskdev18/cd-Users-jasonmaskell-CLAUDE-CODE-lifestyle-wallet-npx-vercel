import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById } from '@/lib/business-db';
import { savePOSCharge, getPOSApiKeyByHash } from '@/lib/pos-db';
import { checkAgeGate } from '@/lib/age-gate';
import type { POSCharge } from '@/types/pos';

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const body = await req.json();
  const { customerWalletId, customerName, amount, currency, reference, note, terminalId } = body;

  if (!customerWalletId) return NextResponse.json({ error: 'customerWalletId required' }, { status: 400 });
  if (!amount || amount <= 0) return NextResponse.json({ error: 'Amount must be positive' }, { status: 400 });
  if (!['GBP', 'EUR'].includes(currency)) return NextResponse.json({ error: 'Currency must be GBP or EUR' }, { status: 400 });
  if (!account.ifAccountIds[currency as 'GBP' | 'EUR']) {
    return NextResponse.json({ error: `Business has no ${currency} account` }, { status: 400 });
  }

  // ── Age gate check ────────────────────────────────────────────────────────
  // Determine effective minimum age: terminal override → account default → none
  let effectiveMinimumAge: number | null = null;
  if (terminalId) {
    const terminal = await getPOSApiKeyByHash(terminalId).catch(() => undefined);
    if (terminal && terminal.minimumAge !== null) {
      effectiveMinimumAge = terminal.minimumAge;
    }
  }
  if (effectiveMinimumAge === null && account.ageVerification?.enabled) {
    effectiveMinimumAge = account.ageVerification.minimumAge;
  }

  if (effectiveMinimumAge !== null) {
    const gate = await checkAgeGate(customerWalletId, effectiveMinimumAge, {
      businessId: session.businessId,
      terminalId: terminalId ?? undefined,
    });
    if (!gate.passed) {
      return NextResponse.json({
        error: gate.message,
        ageGate: { outcome: gate.outcome, minimumAge: gate.minimumAge },
      }, { status: 403 });
    }
  }

  const now = new Date();
  const charge: POSCharge = {
    id: randomBytes(10).toString('hex'),
    businessId: session.businessId,
    businessName: account.businessName,
    customerWalletId,
    customerName: customerName || 'Customer',
    amount: Math.round(amount),
    currency,
    reference: reference || `POS-${Date.now()}`,
    note: note || '',
    status: 'pending_customer',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 5 * 60 * 1000).toISOString(), // 5 min
    completedAt: null,
  };

  await savePOSCharge(charge);

  return NextResponse.json({ charge }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { getPOSCharges } = await import('@/lib/pos-db');
  const charges = await getPOSCharges(session.businessId);
  const recent = charges
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50);

  return NextResponse.json({ charges: recent });
}
