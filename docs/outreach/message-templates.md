# Outreach message templates

Copy for a **human** to send — personally, low-volume, on the channel the
creator invited (their public business email or a manual DM). The app does not
send these. Every message must: identify the sender, be relevant and
personalised, include the creator's tracked **waitlist link**, and carry a
working opt-out. Have these signed off once with the LIA.

Fields to fill in per creator: `{{firstname}}`, `{{handle}}`, `{{sender_name}}`,
`{{waitlist_link}}` (copied from the Approved tab), `{{unsubscribe}}`.

---

## Creators (B2B) — lead with debanking

### Email 1 — the wedge

**Subject:** Keeping your income safe from sudden bank closures

Hi {{firstname}},

I run partnerships at lifestyle.money. We built a payment wallet specifically for
creators and high-risk sectors — the people banks keep closing accounts on with
no warning.

A few things that tend to matter to creators like @{{handle}}:

- **Won't debank you** for what you do — it's who we're built for.
- **Operate under your stage name**, kept separate from your legal identity.
- Get paid by fans **directly**, multi-currency, with in-wallet loyalty.

Early access + waitlist is here: {{waitlist_link}}

{{sender_name}}, lifestyle.money
[address] · Don't want to hear from us? {{unsubscribe}} and we'll stop immediately.

### Email 2 — follow-up (only if no opt-out)

Hi {{firstname}}, quick nudge — early access to lifestyle.money is open and
creators are joining ahead of launch. If banking uncertainty is on your radar,
this is built to remove it. Grab your spot: {{waitlist_link}}

{{sender_name}}, lifestyle.money · {{unsubscribe}}

### Short DM variant (low volume, personalised — where no business email)

Hi {{firstname}} — we built lifestyle.money for creators banks keep dropping:
stage-name account, direct fan payments, won't debank you. Early access here:
{{waitlist_link}} (Reply STOP and I won't message again.)

---

## Fans — never cold-contacted

Fans are **not** in the outreach sequence. They are invited **only** through a
creator's own referral link / KickoffLabs waitlist. Suggested creator-facing
share copy (the creator sends this to their own audience):

> Join me on lifestyle.money — pay me directly, discreetly, with built-in age
> verification and proper security for your money. Early access here: {{creator_referral_link}}

---

## Rules

- The app sends nothing — a human sends these, personally.
- Suppression list is enforced at discovery — never message a suppressed
  handle/email.
- Any reply asking to stop → add to suppression immediately
  (`POST /api/admin/outreach/suppression`).
- Prefer creators with a **public business contact**; otherwise use a manual DM.
- Keep volume low and personalised; this is not bulk spray. No cold email from
  your main domain / SendGrid.
