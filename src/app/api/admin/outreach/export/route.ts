import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import { getOutreachProspects } from '@/lib/outreach-db';
import type { CreatorProspect, ProspectStatus } from '@/types/outreach';

export const dynamic = 'force-dynamic';

const COLUMNS: { header: string; get: (p: CreatorProspect) => string }[] = [
  { header: 'handle', get: (p) => p.handle },
  { header: 'platform', get: (p) => p.platform },
  { header: 'display_name', get: (p) => p.displayName ?? '' },
  { header: 'profile_url', get: (p) => p.profileUrl },
  { header: 'business_email', get: (p) => p.businessEmail ?? '' },
  { header: 'external_links', get: (p) => (p.externalLinks ?? []).join(' | ') },
  { header: 'followers', get: (p) => (p.followerCount ?? '').toString() },
  { header: 'location', get: (p) => p.location ?? '' },
  { header: 'score', get: (p) => p.score.toString() },
  { header: 'source_term', get: (p) => p.sourceTerm ?? '' },
  { header: 'waitlist_link', get: (p) => p.waitlistLink ?? '' },
  { header: 'status', get: (p) => p.status },
  { header: 'discovered_at', get: (p) => p.discoveredAt },
];

function csvCell(value: string): string {
  // Guard against CSV injection and quote fields containing special chars.
  let v = value ?? '';
  if (/^[=+\-@]/.test(v)) v = `'${v}`;
  if (/[",\n\r]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

/**
 * GET /api/admin/outreach/export?status=approved
 * Downloads prospects as CSV (default: approved) for manual, human outreach.
 */
export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = (searchParams.get('status') as ProspectStatus | null) ?? 'approved';

  const prospects = (await getOutreachProspects())
    .filter((p) => p.status === status)
    .sort((a, b) => b.score - a.score);

  const rows = [
    COLUMNS.map((c) => c.header).join(','),
    ...prospects.map((p) => COLUMNS.map((c) => csvCell(c.get(p))).join(',')),
  ];
  const csv = rows.join('\r\n');

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="creator-outreach-${status}-${date}.csv"`,
    },
  });
}
