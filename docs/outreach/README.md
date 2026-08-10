# Creator Outreach pipeline

A compliance-gated engine that discovers adult-sector **creators** from public
profiles and hands a human a clean, prioritised list to reach out to — with a
tracked waitlist link and the creator's public contact for each one.

**The app never sends anything.** No cold email, no automated DMs. That's
deliberate: cold-emailing scraped contacts from your domain (or via a
transactional ESP like SendGrid) wrecks your sending reputation, gets you
blacklisted, and violates ESP terms. Outreach is done by a human, low-volume and
personalised, on the channel the creator invited.

## The compliance model (read this first)

- **Creators only.** We build prospect lists of creators operating as a
  business, from **public** profile data. Fans are **never** scraped or
  cold-contacted — they join only via a creator's own referral link
  (KickoffLabs waitlist), and KickoffLabs captures everyone who signs up.
- **Human-in-the-loop.** Discovery only fills a review queue. Nobody is
  contacted by the system, ever.
- **On approval** the creator gets a UTM-tracked waitlist link and their public
  contact is surfaced — a human then reaches out personally.
- **Lawful basis.** Any B2B outreach a human sends runs on legitimate interest,
  documented in [`LIA.md`](./LIA.md), with an opt-out every time
  ([`privacy-notice-snippet.md`](./privacy-notice-snippet.md)).
- **Suppression is absolute.** Opt-outs / manual suppressions are checked at
  discovery — a suppressed handle/email is never re-added.
- Get a solicitor/DPO to sign off the LIA and the message templates once before
  scaling.

## How it works

```
Apify (public IG/X profiles)
        │  src/lib/apify.ts
        ▼
Normalise + score/qualify           ← src/lib/outreach/discovery.ts
        │  (business-email/link, follower band, creator signals)
        ▼
Store as `pending_review`           ← src/lib/outreach-db.ts (file / Upstash)
        │
        ▼
Admin review console                ← /admin/outreach  (approve / reject / suppress)
        │
        ▼  approve → tracked waitlist link generated (src/lib/outreach/waitlist.ts)
Approved list                       ← copy link + contact in the UI, or export CSV
        │
        ▼
Human reaches out personally        ← low volume, on the creator's invited channel
        │
        ▼
Creator signs up via the link  →  KickoffLabs captures the signup + attribution
```

## Setup

1. Add `APIFY_API_TOKEN` to `.env.local` (local) or Vercel env vars (prod).
   Optionally override `APIFY_INSTAGRAM_ACTOR` / `APIFY_X_ACTOR`.
2. Set `NEXT_PUBLIC_WAITLIST_URL` to your KickoffLabs / Lifestyle.money waitlist
   page (approved creators get a UTM-tracked link to it).
3. Open **Admin → Outreach**, run a discovery, review the queue, approve, then
   copy each waitlist link (or **Export approved → CSV**) and reach out.

## API (all require an admin session)

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/outreach/discover` | Run Apify for `{ platform, terms[], limitPerTerm?, minScore? }`, store new prospects as `pending_review`. |
| `GET`  | `/api/admin/outreach/prospects?status=&platform=` | List prospects + status counts. |
| `PATCH`| `/api/admin/outreach/prospects` | `{ id, action: approve\|reject\|suppress, reason? }`. Approve generates the waitlist link. |
| `GET`  | `/api/admin/outreach/export?status=approved` | Download prospects as CSV. |
| `GET`/`POST` | `/api/admin/outreach/suppression` | View / add do-not-contact entries. |

## Scoring

`src/lib/outreach/discovery.ts` scores each creator 0–100:

- **+40** public business email in bio
- **+15** public external link(s) (Linktree/Beacons/booking)
- **+25** followers 5k–500k (creator sweet spot); +10 >500k; +5 1k–5k
- **+10** business/creator signals in bio (collab, bookings, OnlyFans, 18+, …)
- **+10** location suggests UK/EU

Prospects without a public business contact can still be approved, but there's
no email to reach them — you'd contact them via a manual DM on the platform.

## Notes / limits

- Apify Actor output shapes vary; the normaliser copes with the common fields.
  If you swap Actors, sanity-check the first run in the review queue.
- `run-sync-get-dataset-items` has a ~300s cap — keep `limitPerTerm` modest and
  run a few terms at a time. The `discover` route sets `maxDuration = 300`
  (effective on Vercel Pro).
- Respect the platforms' terms and rate limits; discovery is public-data only.
- If you ever want email *scale*, use a dedicated cold-outreach platform
  (Instantly, Smartlead) on a **separate, warmed** sending domain — never your
  main domain, never SendGrid.
