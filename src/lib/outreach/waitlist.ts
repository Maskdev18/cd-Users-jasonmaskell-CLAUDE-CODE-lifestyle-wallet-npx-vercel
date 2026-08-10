/**
 * lifestyle.money — tracked waitlist link builder.
 *
 * On approval, each creator prospect gets a link to the Lifestyle.money /
 * KickoffLabs waitlist tagged with UTM + creator params, so signups are
 * attributed to this outreach and to the specific creator. KickoffLabs captures
 * query params into lead fields automatically.
 *
 * Config: WAITLIST_BASE_URL (or NEXT_PUBLIC_WAITLIST_URL) — the waitlist page.
 * Falls back to NEXT_PUBLIC_APP_URL so links are always well-formed.
 */

import type { CreatorProspect } from '@/types/outreach';

function baseUrl(): string {
  return (
    process.env.WAITLIST_BASE_URL ||
    process.env.NEXT_PUBLIC_WAITLIST_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'https://lifestyle.money'
  ).replace(/\/+$/, '');
}

/** Build a tracked waitlist link for a creator prospect. */
export function buildWaitlistLink(prospect: CreatorProspect): string {
  const url = new URL(baseUrl());
  const params = url.searchParams;
  params.set('utm_source', 'creator_outreach');
  params.set('utm_medium', prospect.platform);
  params.set('utm_campaign', 'creator_waitlist');
  params.set('ref_handle', prospect.handle);
  params.set('pid', prospect.id);
  if (prospect.sourceTerm) params.set('utm_term', prospect.sourceTerm);
  return url.toString();
}
