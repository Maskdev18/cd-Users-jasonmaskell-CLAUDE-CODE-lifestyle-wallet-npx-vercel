import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import {
  getOutreachProspects,
  getOutreachProspectById,
  saveOutreachProspect,
  saveSuppressionEntry,
} from '@/lib/outreach-db';
import { v4 as uuid } from 'uuid';
import { buildWaitlistLink } from '@/lib/outreach/waitlist';
import type { ProspectStatus } from '@/types/outreach';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/outreach/prospects?status=&platform=
 * Returns prospects (optionally filtered), newest-first, plus status counts.
 */
export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') as ProspectStatus | null;
  const platform = searchParams.get('platform');

  let prospects = await getOutreachProspects();

  const counts = prospects.reduce<Record<string, number>>((acc, p) => {
    acc[p.status] = (acc[p.status] ?? 0) + 1;
    return acc;
  }, {});

  if (status) prospects = prospects.filter((p) => p.status === status);
  if (platform) prospects = prospects.filter((p) => p.platform === platform);

  prospects.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.discoveredAt).getTime() - new Date(a.discoveredAt).getTime();
  });

  return NextResponse.json({ prospects, counts, total: prospects.length });
}

/**
 * PATCH /api/admin/outreach/prospects
 * Body: { id, action: 'approve' | 'reject' | 'suppress', reason? }
 *
 * Human review gate. `suppress` also adds the creator (and email, if any) to the
 * do-not-contact list so they can never be re-discovered or synced.
 */
export async function PATCH(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  let body: { id?: string; action?: string; reason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { id, action, reason } = body;
  if (!id || !action) {
    return NextResponse.json({ error: 'id and action are required' }, { status: 400 });
  }

  const prospect = await getOutreachProspectById(id);
  if (!prospect) return NextResponse.json({ error: 'Prospect not found' }, { status: 404 });

  const now = new Date().toISOString();
  const reviewer = session.email;

  switch (action) {
    case 'approve':
      prospect.status = 'approved';
      prospect.reviewedBy = reviewer;
      prospect.reviewedAt = now;
      // Generate the tracked waitlist link for manual, human outreach.
      prospect.waitlistLink = buildWaitlistLink(prospect);
      break;

    case 'reject':
      prospect.status = 'rejected';
      prospect.reviewedBy = reviewer;
      prospect.reviewedAt = now;
      prospect.rejectionReason = reason;
      break;

    case 'suppress': {
      prospect.status = 'suppressed';
      prospect.reviewedBy = reviewer;
      prospect.reviewedAt = now;
      prospect.rejectionReason = reason || 'Suppressed by reviewer';
      await saveSuppressionEntry({
        id: uuid(),
        value: prospect.handle,
        type: 'handle',
        reason: 'manual',
        addedAt: now,
        addedBy: reviewer,
        note: reason,
      });
      if (prospect.businessEmail) {
        await saveSuppressionEntry({
          id: uuid(),
          value: prospect.businessEmail.toLowerCase(),
          type: 'email',
          reason: 'manual',
          addedAt: now,
          addedBy: reviewer,
          note: reason,
        });
      }
      break;
    }

    default:
      return NextResponse.json({ error: `Unknown action "${action}"` }, { status: 400 });
  }

  await saveOutreachProspect(prospect);
  return NextResponse.json({ prospect });
}
