/**
 * lifestyle.money — HubSpot sync for creator-outreach prospects.
 *
 * Pushes an APPROVED, non-suppressed creator prospect into HubSpot as a contact,
 * tagged with outreach-specific custom properties (see
 * scripts/setup-hubspot-outreach-properties.js to create them once).
 *
 * IMPORTANT: this does not send any message. It only creates/updates the CRM
 * record. Actual outreach is a human-run HubSpot sequence, so the compliance
 * gate (human approval + suppression check) stays upstream of any contact.
 */

import type { CreatorProspect } from '@/types/outreach';

const HUBSPOT_API_BASE = 'https://api.hubapi.com';
const TOKEN = process.env.HUBSPOT_API_TOKEN!;
const PORTAL_ID = process.env.HUBSPOT_PORTAL_ID!;

async function hubspotFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${HUBSPOT_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({} as { message?: string }));
    throw new Error(`HubSpot API error ${res.status}: ${err?.message || res.statusText}`);
  }
  return res.json();
}

/** Map a prospect to HubSpot contact properties (outreach namespace). */
export function prospectToHubspotProperties(p: CreatorProspect): Record<string, string> {
  const props: Record<string, string> = {
    lifecyclestage: 'lead',
    hs_lead_status: 'NEW',
    lm_source: 'creator_outreach',
    lm_outreach_platform: p.platform,
    lm_creator_handle: p.handle,
    lm_creator_profile_url: p.profileUrl,
    lm_outreach_score: String(p.score),
    lm_outreach_consent_basis: p.consentBasis,
    lm_outreach_has_business_contact: String(p.hasBusinessContact),
  };

  if (p.businessEmail) props.email = p.businessEmail;
  if (p.displayName) {
    // Best-effort split of a display name into first/last.
    const parts = p.displayName.trim().split(/\s+/);
    props.firstname = parts[0];
    if (parts.length > 1) props.lastname = parts.slice(1).join(' ');
  }
  if (p.followerCount !== undefined) props.lm_creator_followers = String(p.followerCount);
  if (p.bio) props.lm_creator_bio = p.bio.slice(0, 65000);
  if (p.location) props.lm_creator_location = p.location;
  if (p.sourceTerm) props.lm_outreach_source_term = p.sourceTerm;
  if (p.externalLinks && p.externalLinks.length > 0) {
    props.lm_creator_links = p.externalLinks.join(', ').slice(0, 65000);
  }

  return props;
}

/** Find an existing contact by email. */
async function findContactByEmail(email: string): Promise<string | null> {
  const response = await hubspotFetch<{ results: Array<{ id: string }> }>(
    '/crm/v3/objects/contacts/search',
    {
      method: 'POST',
      body: JSON.stringify({
        filterGroups: [{ filters: [{ propertyName: 'email', operator: 'EQ', value: email }] }],
        properties: ['email'],
        limit: 1,
      }),
    },
  );
  return response.results?.[0]?.id ?? null;
}

/** Find an existing contact by creator handle (custom property). */
async function findContactByHandle(handle: string): Promise<string | null> {
  const response = await hubspotFetch<{ results: Array<{ id: string }> }>(
    '/crm/v3/objects/contacts/search',
    {
      method: 'POST',
      body: JSON.stringify({
        filterGroups: [
          { filters: [{ propertyName: 'lm_creator_handle', operator: 'EQ', value: handle }] },
        ],
        properties: ['lm_creator_handle'],
        limit: 1,
      }),
    },
  );
  return response.results?.[0]?.id ?? null;
}

/**
 * Upsert an approved prospect into HubSpot. Returns the contact id.
 * Dedupes on business email first, then on creator handle.
 */
export async function syncProspectToHubSpot(p: CreatorProspect): Promise<string> {
  const properties = prospectToHubspotProperties(p);

  let existingId: string | null = null;
  if (p.businessEmail) existingId = await findContactByEmail(p.businessEmail);
  if (!existingId) existingId = await findContactByHandle(p.handle);

  if (existingId) {
    await hubspotFetch(`/crm/v3/objects/contacts/${existingId}`, {
      method: 'PATCH',
      body: JSON.stringify({ properties }),
    });
    return existingId;
  }

  const created = await hubspotFetch<{ id: string }>('/crm/v3/objects/contacts', {
    method: 'POST',
    body: JSON.stringify({ properties }),
  });
  return created.id;
}

export function getHubSpotContactUrl(contactId: string): string {
  return `https://app-eu1.hubspot.com/contacts/${PORTAL_ID}/record/0-1/${contactId}`;
}
