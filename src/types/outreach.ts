/**
 * lifestyle.money — Creator Outreach types
 *
 * Compliance model (UK GDPR / PECR):
 *  • We only build prospect lists of CREATORS operating as a business, from
 *    PUBLIC profile data. Fans are never scraped or cold-contacted — they are
 *    reached only via a creator's own referral link (KickoffLabs waitlist).
 *  • A human MUST review and approve every prospect. The app NEVER sends
 *    anything — no email, no DM. On approval it produces a tracked waitlist
 *    link + the creator's public contact so a human can reach out personally,
 *    low-volume, on the channel the creator invited.
 *  • Lawful basis for any B2B outreach is legitimate interest, with a
 *    documented LIA (see docs/outreach/LIA.md). Prospects on the suppression
 *    list are never contacted.
 */

export type OutreachPlatform = 'instagram' | 'x';

export type ProspectStatus =
  | 'pending_review' // discovered, awaiting human approval
  | 'approved'       // human-approved: waitlist link generated, ready for manual outreach
  | 'rejected'       // human-rejected, kept for dedupe/audit
  | 'suppressed';    // opted out / must never be contacted

/** Lawful basis recorded against a prospect (documents why we may contact them). */
export type ConsentBasis = 'legitimate_interest_b2b';

export interface CreatorProspect {
  id: string;
  platform: OutreachPlatform;
  /** Handle without the leading @, lowercased. */
  handle: string;
  displayName?: string;
  profileUrl: string;
  bio?: string;
  followerCount?: number;
  /** Public business email extracted from the bio / profile, if any. */
  businessEmail?: string | null;
  /** Public external links (Linktree, Beacons, booking pages, etc.). */
  externalLinks?: string[];
  location?: string;

  /** The search term (hashtag/keyword) that surfaced this prospect. */
  sourceTerm?: string;

  /** 0–100 qualification score. */
  score: number;
  scoreReasons: string[];
  /** True when we have a public business contact route (email or link). */
  hasBusinessContact: boolean;

  status: ProspectStatus;
  consentBasis: ConsentBasis;

  discoveredAt: string; // ISO
  reviewedBy?: string;  // admin email
  reviewedAt?: string;  // ISO
  rejectionReason?: string;

  /** Tracked Lifestyle.money / KickoffLabs waitlist link, set on approval. */
  waitlistLink?: string;

  notes?: string;
}

/** An entry on the do-not-contact / opt-out list. */
export interface SuppressionEntry {
  id: string;
  /** Lowercased email or handle. */
  value: string;
  type: 'email' | 'handle';
  reason: 'opt_out' | 'manual' | 'bounced' | 'complaint';
  addedAt: string; // ISO
  addedBy?: string; // admin email
  note?: string;
}

/** Input to a discovery run. */
export interface DiscoveryRunInput {
  platform: OutreachPlatform;
  /** Hashtags or keywords (without leading #). */
  terms: string[];
  /** Max prospects to keep per term after qualification. */
  limitPerTerm?: number;
  /** Minimum score required to store a prospect as pending_review. */
  minScore?: number;
}

export interface DiscoveryRunResult {
  platform: OutreachPlatform;
  termsSearched: string[];
  scanned: number;      // raw profiles returned by Apify
  qualified: number;    // passed minScore
  stored: number;       // new prospects saved
  duplicates: number;   // already in the DB
  suppressed: number;   // skipped because on suppression list
  errors: string[];
}
