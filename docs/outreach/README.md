# Creator Outreach pipeline

A compliance-gated engine that discovers adult-sector **creators** from public
profiles, lets a human review them, and syncs approved prospects into HubSpot
for B2B outreach. It is a module inside the wallet app — it feeds the CRM you
already run; it does not send messages itself.

## The compliance model (read this first)

- **Creators only.** We build prospect lists of creators operating as a
  business, from **public** profile data. Fans are **never** scraped or
  cold-contacted — they join only via a creator's own referral link
  (KickoffLabs waitlist).
- **Human-in-the-loop.** Discovery only fills a review queue. Nothing reaches
  HubSpot — and nobody is contacted — until an admin approves a prospect.
- **Lawful basis.** B2B outreach runs on legitimate interest, documented in
  [`LIA.md`](./LIA.md), with an opt-out in every message and a privacy notice
  ([`privacy-notice-snippet.md`](./privacy-notice-snippet.md)).
- **Suppression is absolute.** Opt-outs and manual suppressions are checked at
  both discovery and sync — a suppressed handle/email is never re-added or
  synced.
- Get a solicitor/DPO to sign off the LIA and the first message templates once
  before scaling.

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
        ▼  approved + has business contact + not suppressed
Sync to HubSpot as a contact        ← src/lib/hubspot-outreach.ts
        │  (lm_outreach_* / lm_creator_* properties)
        ▼
Human-run HubSpot sequence          ← actual outreach lives in HubSpot
```

## Setup

1. Add `APIFY_API_TOKEN` to `.env.local` (local) or Vercel env vars (prod).
   Optionally override `APIFY_INSTAGRAM_ACTOR` / `APIFY_X_ACTOR`.
2. Create the HubSpot custom properties once:
   ```bash
   npm run setup:hubspot:outreach
   ```
3. Open **Admin → Outreach**, run a discovery, review the queue, approve, then
   **Sync approved → HubSpot**.

## API (all require an admin session)

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/outreach/discover` | Run Apify for `{ platform, terms[], limitPerTerm?, minScore? }`, store new prospects as `pending_review`. |
| `GET`  | `/api/admin/outreach/prospects?status=&platform=` | List prospects + status counts. |
| `PATCH`| `/api/admin/outreach/prospects` | `{ id, action: approve\|reject\|suppress, reason? }`. |
| `POST` | `/api/admin/outreach/sync` | Push approved (non-suppressed, has-contact) prospects to HubSpot. |
| `GET`/`POST` | `/api/admin/outreach/suppression` | View / add do-not-contact entries. |

## Scoring

`src/lib/outreach/discovery.ts` scores each creator 0–100:

- **+40** public business email in bio
- **+15** public external link(s) (Linktree/Beacons/booking)
- **+25** followers 5k–500k (creator sweet spot); +10 >500k; +5 1k–5k
- **+10** business/creator signals in bio (collab, bookings, OnlyFans, 18+, …)
- **+10** location suggests UK/EU

Only prospects with a **public business contact** can be synced — that keeps
outreach on B2B footing.

## Notes / limits

- Apify Actor output shapes vary; the normaliser copes with the common fields.
  If you swap Actors, sanity-check the first run in the review queue.
- `run-sync-get-dataset-items` has a ~300s cap — keep `limitPerTerm` modest and
  run a few terms at a time. The `discover` route sets `maxDuration = 300`
  (effective on Vercel Pro).
- Respect the platforms' terms and rate limits; discovery is public-data only.
