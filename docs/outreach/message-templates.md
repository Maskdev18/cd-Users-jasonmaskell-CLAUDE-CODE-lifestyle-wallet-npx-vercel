# Outreach message templates

Approved, compliance-checked copy for the human-run HubSpot sequence. Every
message must: identify the sender, be relevant and personalised, and carry a
working opt-out. Have these signed off once with the LIA.

Merge fields: `{{firstname}}`, `{{lm_creator_handle}}`, `{{sender_name}}`,
`{{unsubscribe}}`.

---

## Creators (B2B) — lead with debanking

### Email 1 — the wedge

**Subject:** Keeping your income safe from sudden bank closures

Hi {{firstname}},

I run partnerships at lifestyle.money. We built a payment wallet specifically for
creators and high-risk sectors — the people banks keep closing accounts on with
no warning.

A few things that tend to matter to creators like @{{lm_creator_handle}}:

- **Won't debank you** for what you do — it's who we're built for.
- **Operate under your stage name**, kept separate from your legal identity.
- Get paid by fans **directly**, multi-currency, with in-wallet loyalty.

Worth a 10-minute look? Happy to send early access.

{{sender_name}}, lifestyle.money
[address] · Don't want to hear from us? {{unsubscribe}} and we'll stop immediately.

### Email 2 — follow-up (only if no opt-out)

Hi {{firstname}}, quick nudge — early access to lifestyle.money is open and
creators are joining ahead of launch. If banking uncertainty is on your radar,
this is built to remove it. Want the link?

{{sender_name}}, lifestyle.money · {{unsubscribe}}

### Short DM variant (low volume, personalised — where no business email)

Hi {{firstname}} — we built lifestyle.money for creators banks keep dropping:
stage-name account, direct fan payments, won't debank you. Open to a quick look
at early access? (Reply STOP and I won't message again.)

---

## Fans — never cold-contacted

Fans are **not** in the outreach sequence. They are invited **only** through a
creator's own referral link / KickoffLabs waitlist. Suggested creator-facing
share copy (the creator sends this to their own audience):

> Join me on lifestyle.money — pay me directly, discreetly, with built-in age
> verification and proper security for your money. Early access here: {{creator_referral_link}}

---

## Rules baked into the workflow

- Suppression list is enforced at discovery and sync — never message a
  suppressed handle/email.
- Any reply asking to stop → add to suppression immediately
  (`POST /api/admin/outreach/suppression`).
- Only prospects with a **public business contact** are synced/contacted.
- Keep volume low and personalised; this is not bulk spray.
