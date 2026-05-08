import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getPOSChargeById, savePOSCharge } from '@/lib/pos-db';
import { getBusinessAccountById } from '@/lib/business-db';
import { checkAgeGate } from '@/lib/age-gate';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { id } = await params;
  const charge = await getPOSChargeById(id);
  if (!charge || charge.businessId !== session.businessId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // Auto-expire stale pending charges
  if (charge.status === 'pending_customer' && new Date(charge.expiresAt) < new Date()) {
    charge.status = 'expired';
    charge.updatedAt = new Date().toISOString();
    await savePOSCharge(charge);
  }

  return NextResponse.json({ charge });
}

// Wallet app calls this to approve/decline a charge
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { action } = await req.json(); // 'approve' | 'decline'

  const charge = await getPOSChargeById(id);
  if (!charge) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (charge.status !== 'pending_customer') {
    return NextResponse.json({ error: 'Charge is no longer pending' }, { status: 409 });
  }

  // Re-check age gate on approval (customer may have scanned before verification completed)
  if (action === 'approve') {
    const account = await getBusinessAccountById(charge.businessId);
    if (account?.ageVerification?.enabled) {
      const gate = await checkAgeGate(charge.customerWalletId, account.ageVerification.minimumAge, {
        businessId: charge.businessId,
        chargeId: charge.id,
      });
      if (!gate.passed) {
        return NextResponse.json({
          error: gate.message,
          ageGate: { outcome: gate.outcome, minimumAge: gate.minimumAge },
        }, { status: 403 });
      }
    }
  }

  const now = new Date().toISOString();
  if (action === 'approve') {
    charge.status = 'completed';
    charge.completedAt = now;
  } else if (action === 'decline') {
    charge.status = 'declined';
  } else {
    return NextResponse.json({ error: 'action must be approve or decline' }, { status: 400 });
  }

  charge.updatedAt = now;
  await savePOSCharge(charge);

  return NextResponse.json({ charge });
}
