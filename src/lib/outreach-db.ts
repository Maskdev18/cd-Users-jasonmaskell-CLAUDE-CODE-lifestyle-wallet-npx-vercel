/**
 * Creator-outreach storage router — same pattern as affiliate-db.ts.
 *
 * • Locally (no UPSTASH_REDIS_REST_URL set) → file-based JSON in /data/
 * • On Vercel (UPSTASH_REDIS_REST_URL set)  → Upstash Redis via redis-adapter
 */

import * as fileAdapter from './db/file-adapter';
import type { CreatorProspect, SuppressionEntry, OutreachPlatform } from '@/types/outreach';

async function adapter() {
  if (process.env.UPSTASH_REDIS_REST_URL) {
    return import('./db/redis-adapter');
  }
  return fileAdapter;
}

// ─── Prospects ────────────────────────────────────────────────────────────────

export async function getOutreachProspects(): Promise<CreatorProspect[]> {
  return (await adapter()).getOutreachProspects();
}

export async function getOutreachProspectById(id: string): Promise<CreatorProspect | undefined> {
  return (await adapter()).getOutreachProspectById(id);
}

export async function getOutreachProspectByHandle(
  platform: OutreachPlatform,
  handle: string,
): Promise<CreatorProspect | undefined> {
  return (await adapter()).getOutreachProspectByHandle(platform, handle);
}

export async function saveOutreachProspect(prospect: CreatorProspect): Promise<void> {
  return (await adapter()).saveOutreachProspect(prospect);
}

// ─── Suppression list ─────────────────────────────────────────────────────────

export async function getSuppressionEntries(): Promise<SuppressionEntry[]> {
  return (await adapter()).getSuppressionEntries();
}

export async function getSuppressionByValue(value: string): Promise<SuppressionEntry | undefined> {
  return (await adapter()).getSuppressionByValue(value);
}

export async function saveSuppressionEntry(entry: SuppressionEntry): Promise<void> {
  return (await adapter()).saveSuppressionEntry(entry);
}

/**
 * Is this prospect suppressed? Checks both the handle and (if present) the
 * business email against the do-not-contact list.
 */
export async function isProspectSuppressed(prospect: CreatorProspect): Promise<boolean> {
  const checks = [`${prospect.handle}`];
  if (prospect.businessEmail) checks.push(prospect.businessEmail.toLowerCase());
  for (const v of checks) {
    if (await getSuppressionByValue(v)) return true;
  }
  return false;
}
