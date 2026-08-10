import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import { getAdminSession } from '@/lib/admin-auth';
import {
  runActorSync,
  INSTAGRAM_ACTOR,
  X_ACTOR,
  instagramHashtagInput,
  xKeywordInput,
} from '@/lib/apify';
import { buildProspects } from '@/lib/outreach/discovery';
import {
  getOutreachProspectByHandle,
  saveOutreachProspect,
  getSuppressionByValue,
} from '@/lib/outreach-db';
import type { DiscoveryRunInput, DiscoveryRunResult, OutreachPlatform } from '@/types/outreach';

// Apify runs can take a while — allow up to 5 min (effective on Vercel Pro).
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/outreach/discover
 * Body: { platform, terms[], limitPerTerm?, minScore? }
 *
 * Runs an Apify Actor per term, qualifies the results, and stores NEW creators
 * as `pending_review`. Never contacts anyone — this only builds the review queue.
 */
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  let body: DiscoveryRunInput;
  try {
    body = (await req.json()) as DiscoveryRunInput;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const platform = body.platform;
  if (platform !== 'instagram' && platform !== 'x') {
    return NextResponse.json({ error: 'platform must be "instagram" or "x"' }, { status: 400 });
  }

  const terms = (body.terms || [])
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean)
    .slice(0, 10);
  if (terms.length === 0) {
    return NextResponse.json({ error: 'Provide at least one term' }, { status: 400 });
  }

  const limitPerTerm = Math.min(Math.max(body.limitPerTerm ?? 50, 1), 200);
  const minScore = Math.min(Math.max(body.minScore ?? 40, 0), 100);

  const result: DiscoveryRunResult = {
    platform,
    termsSearched: terms,
    scanned: 0,
    qualified: 0,
    stored: 0,
    duplicates: 0,
    suppressed: 0,
    errors: [],
  };

  for (const term of terms) {
    try {
      const actorId = platform === 'instagram' ? INSTAGRAM_ACTOR : X_ACTOR;
      const input =
        platform === 'instagram'
          ? instagramHashtagInput(term, limitPerTerm)
          : xKeywordInput(term, limitPerTerm);

      const items = await runActorSync(actorId, input);
      result.scanned += items.length;

      const { candidates } = buildProspects(items, {
        platform: platform as OutreachPlatform,
        sourceTerm: term,
        minScore,
        makeId: uuid,
      });
      result.qualified += candidates.length;

      for (const c of candidates) {
        // Skip anything already known (dedupe on platform+handle).
        const existing = await getOutreachProspectByHandle(platform, c.handle);
        if (existing) {
          result.duplicates += 1;
          continue;
        }
        // Skip anyone on the do-not-contact list (handle or email).
        const suppressedByHandle = await getSuppressionByValue(c.handle);
        const suppressedByEmail = c.businessEmail
          ? await getSuppressionByValue(c.businessEmail)
          : undefined;
        if (suppressedByHandle || suppressedByEmail) {
          result.suppressed += 1;
          continue;
        }
        await saveOutreachProspect(c);
        result.stored += 1;
      }
    } catch (err) {
      result.errors.push(
        `Term "${term}": ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return NextResponse.json(result);
}
