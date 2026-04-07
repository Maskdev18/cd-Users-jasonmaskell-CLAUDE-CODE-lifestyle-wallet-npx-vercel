import { NextResponse } from 'next/server';
import { getBusinessSession } from '@/lib/business-auth';
import { getBusinessAccountById } from '@/lib/business-db';
import { getLiveBalances } from '@/lib/integrated-finance';

export async function GET() {
  const session = await getBusinessSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const account = await getBusinessAccountById(session.businessId);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }

  // Fetch live balances from Integrated Finance using the business IF client
  let balances = { GBP: 0, EUR: 0 };
  try {
    if (account.ifAccountIds.GBP && account.ifAccountIds.EUR) {
      const raw = await getLiveBalances(account.ifAccountIds.GBP, account.ifAccountIds.EUR);
      balances = { GBP: raw.gbp, EUR: raw.eur };
    } else {
      // Sandbox mock balances for demo
      balances = { GBP: 1250000, EUR: 850000 }; // £12,500.00 / €8,500.00
    }
  } catch (err) {
    console.warn('[business/accounts] Could not fetch IF balances, using mock:', err);
    balances = { GBP: 1250000, EUR: 850000 };
  }

  const fmt = (minor: number) => (minor / 100).toFixed(2);

  return NextResponse.json({
    accounts: [
      {
        currency: 'GBP',
        balance: balances.GBP,
        display: `£${fmt(balances.GBP)}`,
        accountNumber: account.ifAccountIds.GBP || 'SANDBOX',
        sortCode: '20-00-00',
        type: 'Business Current',
      },
      {
        currency: 'EUR',
        balance: balances.EUR,
        display: `€${fmt(balances.EUR)}`,
        iban: account.ifAccountIds.EUR || 'SANDBOX-IBAN',
        bic: 'LFSTGB2L',
        type: 'Business Euro',
      },
    ],
    ifClientId: account.ifClientId || null,
  });
}
