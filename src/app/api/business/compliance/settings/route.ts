import { NextRequest, NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById, saveBusinessAccount } from '@/lib/business-db';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  return NextResponse.json({
    signatories: account.signatories ?? [],
    minApprovalsRequired: account.minApprovalsRequired ?? 1,
    whitelistEnabled: account.whitelistEnabled ?? false,
    ageVerification: account.ageVerification ?? { enabled: false, minimumAge: 18 },
    complianceTier: account.complianceTier ?? 'sme',
    companyNumber: account.companyNumber,
    taxCode: account.taxCode,
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getBusinessSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const account = await getBusinessAccountById(session.businessId);
  if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const body = await req.json();
  const now = new Date().toISOString();

  if ('signatories' in body) {
    if (!Array.isArray(body.signatories)) {
      return NextResponse.json({ error: 'signatories must be an array' }, { status: 400 });
    }
    account.signatories = body.signatories;
  }

  if ('minApprovalsRequired' in body) {
    const min = Number(body.minApprovalsRequired);
    if (!Number.isInteger(min) || min < 1) {
      return NextResponse.json({ error: 'minApprovalsRequired must be a positive integer' }, { status: 400 });
    }
    const totalSignatories = 1 + (account.signatories?.length ?? 0);
    if (min > totalSignatories) {
      return NextResponse.json({
        error: `minApprovalsRequired (${min}) cannot exceed total signatories (${totalSignatories})`,
      }, { status: 400 });
    }
    account.minApprovalsRequired = min;
  }

  if ('whitelistEnabled' in body) {
    account.whitelistEnabled = Boolean(body.whitelistEnabled);
  }

  if ('ageVerification' in body) {
    const av = body.ageVerification as { enabled?: boolean; minimumAge?: number };
    const current = account.ageVerification ?? { enabled: false, minimumAge: 18 };
    const enabled = 'enabled' in av ? Boolean(av.enabled) : current.enabled;
    const minimumAge = 'minimumAge' in av ? Number(av.minimumAge) : current.minimumAge;
    if (!Number.isInteger(minimumAge) || minimumAge < 18 || minimumAge > 25) {
      return NextResponse.json({ error: 'minimumAge must be an integer between 18 and 25' }, { status: 400 });
    }
    account.ageVerification = { enabled, minimumAge };
  }

  account.updatedAt = now;
  await saveBusinessAccount(account);

  return NextResponse.json({
    signatories: account.signatories,
    minApprovalsRequired: account.minApprovalsRequired,
    whitelistEnabled: account.whitelistEnabled,
    ageVerification: account.ageVerification ?? { enabled: false, minimumAge: 18 },
  });
}
