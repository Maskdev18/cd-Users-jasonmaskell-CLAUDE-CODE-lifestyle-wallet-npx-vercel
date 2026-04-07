import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getBusinessSession } from '@/lib/business-auth';
import { getSavedPayees, savePayee } from '@/lib/business-db';
import { SavedPayee } from '@/types/business';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const payees = await getSavedPayees(session.businessId);
  return NextResponse.json({ payees });
}

export async function POST(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const body = await req.json();
  const { name, paymentType, accountNumber, sortCode, iban, bic, walletId, defaultReference, currency } = body;

  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  if (!['faster_payments', 'sepa', 'wallet_transfer'].includes(paymentType))
    return NextResponse.json({ error: 'Invalid payment type' }, { status: 400 });
  if (!['GBP', 'EUR'].includes(currency))
    return NextResponse.json({ error: 'Invalid currency' }, { status: 400 });

  const now = new Date().toISOString();
  const payee: SavedPayee = {
    id: `payee_${uuidv4()}`,
    businessAccountId: session.businessId,
    name: name.trim(),
    paymentType,
    accountNumber: accountNumber?.trim(),
    sortCode: sortCode?.replace(/-/g, '').trim(),
    iban: iban?.trim().toUpperCase().replace(/\s/g, ''),
    bic: bic?.trim().toUpperCase(),
    walletId: walletId?.trim(),
    defaultReference: defaultReference?.trim(),
    currency,
    createdAt: now,
    updatedAt: now,
  };

  await savePayee(payee);
  return NextResponse.json({ payee }, { status: 201 });
}
