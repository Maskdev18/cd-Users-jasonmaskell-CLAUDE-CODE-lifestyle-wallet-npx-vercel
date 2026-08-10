import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import {
  getOutreachProspects,
  getOutreachProspectById,
  saveOutreachProspect,
  isProspectSuppressed,
} from '@/lib/outreach-db';
import { syncProspectToHubSpot } from '@/lib/hubspot-outreach';
import type { CreatorProspect } from '@/types/outreach';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/outreach/sync
 * Body: { ids?: string[] }  — if omitted, syncs ALL approved prospects.
 *
 * Pushes approved, non-suppressed prospects into HubSpot as contacts. Enforces
 * the compliance gate: only `approved` prospects with a public business contact
 * are synced, and anyone on the suppression list is skipped.
 */
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  let ids: string[] | undefined;
  try {
    const body = (await req.json().catch(() => ({}))) as { ids?: string[] };
    ids = body.ids;
  } catch {
    ids = undefined;
  }

  let targets: CreatorProspect[];
  if (ids && ids.length > 0) {
    const found = await Promise.all(ids.map((id) => getOutreachProspectById(id)));
    targets = found.filter(Boolean) as CreatorProspect[];
  } else {
    targets = (await getOutreachProspects()).filter((p) => p.status === 'approved');
  }

  const summary = {
    requested: targets.length,
    synced: 0,
    skippedNotApproved: 0,
    skippedNoContact: 0,
    skippedSuppressed: 0,
    errors: [] as string[],
  };

  for (const p of targets) {
    if (p.status !== 'approved') {
      summary.skippedNotApproved += 1;
      continue;
    }
    if (!p.hasBusinessContact) {
      // No public business route — do not contact on a B2B basis.
      summary.skippedNoContact += 1;
      continue;
    }
    if (await isProspectSuppressed(p)) {
      summary.skippedSuppressed += 1;
      continue;
    }

    try {
      const contactId = await syncProspectToHubSpot(p);
      p.hubspotContactId = contactId;
      p.status = 'synced';
      p.syncedAt = new Date().toISOString();
      await saveOutreachProspect(p);
      summary.synced += 1;
    } catch (err) {
      summary.errors.push(
        `${p.handle}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return NextResponse.json(summary);
}
