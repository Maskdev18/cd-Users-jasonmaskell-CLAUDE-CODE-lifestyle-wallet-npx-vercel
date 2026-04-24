import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getBusinessSession } from '@/lib/business-auth';
import { getWhitelistedPayees, saveWhitelistedPayee } from '@/lib/business-db';
import type { WhitelistedPayee } from '@/types/compliance';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const payees = await getWhitelistedPayees(session.businessId);
  return NextResponse.json({ payees });
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const body = await req.json();
  const { name, paymentType, accountNumber, sortCode, iban, walletId, note } = body;

  if (!name || !paymentType) {
    return NextResponse.json({ error: 'name and paymentType are required' }, { status: 400 });
  }
  if (!['faster_payments', 'sepa', 'wallet_transfer'].includes(paymentType)) {
    return NextResponse.json({ error: 'Invalid paymentType' }, { status: 400 });
  }
  if (paymentType === 'faster_payments' && (!accountNumber || !sortCode)) {
    return NextResponse.json({ error: 'accountNumber and sortCode required for faster_payments' }, { status: 400 });
  }
  if (paymentType === 'sepa' && !iban) {
    return NextResponse.json({ error: 'iban required for sepa' }, { status: 400 });
  }
  if (paymentType === 'wallet_transfer' && !walletId) {
    return NextResponse.json({ error: 'walletId required for wallet_transfer' }, { status: 400 });
  }

  const payee: WhitelistedPayee = {
    id: `wl_${uuidv4()}`,
    businessId: session.businessId,
    name,
    paymentType,
    accountNumber: accountNumber || undefined,
    sortCode: sortCode?.replace(/-/g, '') || undefined,
    iban: iban?.replace(/\s/g, '') || undefined,
    walletId: walletId || undefined,
    note: note || undefined,
    addedByWalletUserId: session.businessId,
    createdAt: new Date().toISOString(),
  };

  await saveWhitelistedPayee(payee);
  return NextResponse.json({ payee }, { status: 201 });
}
