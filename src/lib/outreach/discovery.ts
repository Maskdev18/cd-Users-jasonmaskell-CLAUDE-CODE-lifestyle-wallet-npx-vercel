/**
 * lifestyle.money — Creator discovery: normalise + qualify.
 *
 * Turns raw Apify Actor output (which varies by Actor) into scored
 * CreatorProspect candidates. Pure functions — no network, no storage — so the
 * scoring is easy to unit-test and reason about.
 */

import type { ApifyItem } from '@/lib/apify';
import type {
  CreatorProspect,
  OutreachPlatform,
} from '@/types/outreach';

// ─── Field extraction helpers ─────────────────────────────────────────────────

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function num(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() && !Number.isNaN(Number(v))) return Number(v);
  return undefined;
}

function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_RE = /https?:\/\/[^\s"'<>)]+/gi;

export function extractEmail(text?: string): string | null {
  if (!text) return null;
  const m = text.match(EMAIL_RE);
  return m ? m[0].toLowerCase() : null;
}

export function extractLinks(...texts: (string | undefined)[]): string[] {
  const out = new Set<string>();
  for (const t of texts) {
    if (!t) continue;
    const m = t.match(URL_RE);
    if (m) m.forEach((u) => out.add(u.replace(/[.,);]+$/, '')));
  }
  return Array.from(out);
}

// ─── Normalisation ────────────────────────────────────────────────────────────

interface RawCreator {
  handle: string;
  displayName?: string;
  bio?: string;
  followerCount?: number;
  location?: string;
  externalUrl?: string;
}

/** Pull a creator record out of one Apify item, coping with several shapes. */
function normaliseItem(item: ApifyItem): RawCreator | null {
  // The author/owner may be nested (tweet.author, post.owner) or flat.
  const nested =
    (item.author as Record<string, unknown> | undefined) ||
    (item.owner as Record<string, unknown> | undefined) ||
    (item.user as Record<string, unknown> | undefined) ||
    {};
  const src: Record<string, unknown> = { ...nested, ...item };

  const handle = str(
    pick(src, [
      'ownerUsername',
      'username',
      'userName',
      'screen_name',
      'handle',
    ]),
  );
  if (!handle) return null;

  const displayName = str(
    pick(src, ['ownerFullName', 'fullName', 'name', 'displayName']),
  );
  const bio = str(
    pick(src, ['biography', 'bio', 'description', 'rawDescription', 'renderedDescription']),
  );
  const followerCount = num(
    pick(src, ['followersCount', 'followers', 'followersCount', 'followers_count']),
  );
  const location = str(pick(src, ['location', 'city', 'addressStreet']));
  const externalUrl = str(pick(src, ['externalUrl', 'website', 'url']));

  return {
    handle: handle.replace(/^@/, '').toLowerCase(),
    displayName,
    bio,
    followerCount,
    location,
    externalUrl,
  };
}

function profileUrl(platform: OutreachPlatform, handle: string): string {
  return platform === 'instagram'
    ? `https://instagram.com/${handle}`
    : `https://x.com/${handle}`;
}

// ─── Qualification / scoring ──────────────────────────────────────────────────

// Signals that a profile is a creator running a business (not a random account).
const BUSINESS_KEYWORDS = [
  'onlyfans', 'fansly', 'linktr', 'beacons', 'allmylinks', 'booking', 'bookings',
  'collab', 'collabs', 'enquir', 'enquiries', 'inquiries', 'business', 'promo',
  'dm for', 'subscribe', 'exclusive content', '18+', 'creator', 'model',
];

interface Scored {
  score: number;
  reasons: string[];
  hasBusinessContact: boolean;
}

export function scoreCreator(c: RawCreator): Scored {
  const reasons: string[] = [];
  let score = 0;

  const bio = (c.bio || '').toLowerCase();
  const email = extractEmail(c.bio);
  const links = extractLinks(c.bio, c.externalUrl);
  const hasBusinessContact = Boolean(email) || links.length > 0;

  if (email) {
    score += 40;
    reasons.push('Public business email in bio (+40)');
  }
  if (links.length > 0) {
    score += 15;
    reasons.push(`Public external link(s) (+15)`);
  }

  const f = c.followerCount ?? 0;
  if (f >= 5000 && f <= 500000) {
    score += 25;
    reasons.push('Follower count in creator sweet spot 5k–500k (+25)');
  } else if (f > 500000) {
    score += 10;
    reasons.push('Large following >500k (+10)');
  } else if (f >= 1000) {
    score += 5;
    reasons.push('Following 1k–5k (+5)');
  }

  const kw = BUSINESS_KEYWORDS.filter((k) => bio.includes(k));
  if (kw.length > 0) {
    score += 10;
    reasons.push(`Business/creator signals in bio: ${kw.slice(0, 4).join(', ')} (+10)`);
  }

  // Target-market hint (UK/EU) — soft signal only.
  const loc = (c.location || '').toLowerCase();
  if (/\b(uk|united kingdom|england|scotland|wales|london|ireland|eu|europe)\b/.test(loc)) {
    score += 10;
    reasons.push('Location suggests UK/EU target market (+10)');
  }

  return { score: Math.min(100, score), reasons, hasBusinessContact };
}

// ─── Public: build prospects from raw Apify items ─────────────────────────────

export interface BuildOptions {
  platform: OutreachPlatform;
  sourceTerm: string;
  minScore: number;
  makeId: () => string;
  now?: () => string;
}

/**
 * Convert raw Apify items into qualified prospect candidates.
 * De-duplicates by handle within the batch (post-based Actors repeat authors),
 * keeping the richest record, and drops anything below minScore.
 */
export function buildProspects(
  items: ApifyItem[],
  opts: BuildOptions,
): { candidates: CreatorProspect[]; scanned: number } {
  const now = opts.now ?? (() => new Date().toISOString());
  const byHandle = new Map<string, RawCreator>();

  for (const item of items) {
    const c = normaliseItem(item);
    if (!c) continue;
    const existing = byHandle.get(c.handle);
    if (!existing) {
      byHandle.set(c.handle, c);
    } else {
      // Merge — keep the most complete view of the creator.
      byHandle.set(c.handle, {
        handle: c.handle,
        displayName: existing.displayName || c.displayName,
        bio: (existing.bio && existing.bio.length >= (c.bio?.length ?? 0)) ? existing.bio : c.bio,
        followerCount: existing.followerCount ?? c.followerCount,
        location: existing.location || c.location,
        externalUrl: existing.externalUrl || c.externalUrl,
      });
    }
  }

  const candidates: CreatorProspect[] = [];
  for (const c of Array.from(byHandle.values())) {
    const { score, reasons, hasBusinessContact } = scoreCreator(c);
    if (score < opts.minScore) continue;

    candidates.push({
      id: opts.makeId(),
      platform: opts.platform,
      handle: c.handle,
      displayName: c.displayName,
      profileUrl: profileUrl(opts.platform, c.handle),
      bio: c.bio,
      followerCount: c.followerCount,
      businessEmail: extractEmail(c.bio),
      externalLinks: extractLinks(c.bio, c.externalUrl),
      location: c.location,
      sourceTerm: opts.sourceTerm,
      score,
      scoreReasons: reasons,
      hasBusinessContact,
      status: 'pending_review',
      consentBasis: 'legitimate_interest_b2b',
      discoveredAt: now(),
    });
  }

  // Highest-scoring first.
  candidates.sort((a, b) => b.score - a.score);
  return { candidates, scanned: byHandle.size };
}
