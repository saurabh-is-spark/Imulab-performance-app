# Onboarding: individual coach vs gym (using today’s flows)

The app today is built around **roles**: **client**, **partner** (practitioner/coach using the partner app), **admin**. There is **no “organisation” or gym entity** in the data model yet — that’s the main gap for a **gym** as a first-class customer.

## Individual coach (works with what you have)

1. **Admin** (`assign-client` or equivalent) or self-serve signup → create **partner** account (coach).
2. Coach completes **partner onboarding**: profile/directory (`settings`, coach profile), **client invites** (`clients` → invite flow).
3. **Client** signs up → **links** that coach (`link-partner` / directory) → **consent** for data sharing → results and **care plans** flow as today.

**Onboarding emphasis for coaches:** clear checklist: account → profile visible in directory → invite template / link → first client linked → first plan sent.

## Gym (facility with multiple coaches)

You have three realistic patterns **without** a big org rebuild:

### A. Gym as **distribution**, not tenant (fastest)

- IMULAB contracts with the **gym brand** for marketing / pricing / kits.
- Each **coach** is still a normal **partner** account (or head coach gets one account and “owns” clients operationally outside the app).
- **Clients** link to **their** coach as today. The gym doesn’t appear in the app as an entity.

*Use when:* gym is a sales channel, not a shared medical record holder.

### B. **Head coach** partner + **delegation** (medium — product work)

- One **partner** account = “Gym X — performance” with a **team** of sub-users (not in app today).
- Requires backend: `organisationId`, **roles** (owner, coach, viewer), client assignment to a coach under the org.

*Use when:* gym wants one bill, shared client roster, audit trail under one brand.

### C. **Separate partner per coach**, shared **white-label** link (today + light ops)

- Each coach at the gym gets a **partner** login (or shared tablet with one coach for demos only — not ideal for privacy).
- Gym landing page lists “Our coaches on IMULAB” deep-linking into **link-partner** with pre-filtered directory.

*Use when:* you want speed now; accept multiple subscriptions or one gym-paid bundle reconciled **off-app**.

## Recommendation

- **Ship coach onboarding** on path **A** + **C** (directory, invites, link-partner, consent) — matches the current app.
- Add **gym** only when you have a concrete contract that needs **B** (org + team + billing once).

Link: client home **“Link practitioner”** CTA and partner **invites** are the spine for both; gyms become a **go-to-market wrapper** until orgs exist in the schema.

**Affiliate / discount / kickback / Meta GTM:** see **`docs/AFFILIATE_GYM_COACH_PROGRAM.md`** (10% member + 10% partner model, optional labs for gyms, referral without test purchase).
