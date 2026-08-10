import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import { getAdminSession } from '@/lib/admin-auth';
import { getSuppressionEntries, saveSuppressionEntry } from '@/lib/outreach-db';
import type { SuppressionEntry } from '@/types/outreach';

export const dynamic = 'force-dynamic';

/** GET /api/admin/outreach/suppression — list the do-not-contact entries. */
export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const entries = await getSuppressionEntries();
  return NextResponse.json({ entries, total: entries.length });
}

/**
 * POST /api/admin/outreach/suppression
 * Body: { value, type?, reason?, note? }
 *
 * Add an email or handle to the do-not-contact list. Use this to honour opt-out
 * requests immediately — suppressed values are never discovered or synced again.
 */
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  let body: { value?: string; type?: string; reason?: string; note?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const raw = (body.value || '').trim();
  if (!raw) return NextResponse.json({ error: 'value is required' }, { status: 400 });

  const value = raw.replace(/^@/, '').toLowerCase();
  const type: SuppressionEntry['type'] =
    body.type === 'email' || body.type === 'handle'
      ? body.type
      : value.includes('@')
        ? 'email'
        : 'handle';
  const reason: SuppressionEntry['reason'] =
    body.reason === 'opt_out' ||
    body.reason === 'bounced' ||
    body.reason === 'complaint' ||
    body.reason === 'manual'
      ? body.reason
      : 'opt_out';

  const entry: SuppressionEntry = {
    id: uuid(),
    value,
    type,
    reason,
    addedAt: new Date().toISOString(),
    addedBy: session.email,
    note: body.note,
  };

  await saveSuppressionEntry(entry);
  return NextResponse.json({ entry });
}
