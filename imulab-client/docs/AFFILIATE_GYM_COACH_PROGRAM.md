# Affiliate program: coaches, gyms, Meta acquisition

Draft for product, ops, and legal review. Numbers (10%) are **placeholders** until finance agrees.

## Vision (what you described)

- **Coaches and gyms** can sign up as **partners** (same app surface: “partner” role today).
- **Gyms** may **not** want access to **blood results** — they still want **member benefit** (discount) and **revenue share** (kickback on eligible purchases).
- **Members** choose **what to share** (consent / scope) — aligns with existing **data sharing** thinking.
- **Plans** (e.g. supplement stacks) can be built for clients **like today’s coach flow** — gym acts as the **linked partner** for that member.
- **Affiliate / referral** should work **beyond** “bought a blood test” — e.g. **supplements only**, or **signup attribution** with a future purchase.
- **GTM:** sell via **Meta ads** to coaches and gyms with a clear **“what you earn”** story (discount for members + kickback on tests, subs, supplements where contracted).

## How this maps to the **current** app

| Idea | Today (codebase) | Gap |
|------|------------------|-----|
| Partner = coach **or** gym | Single **`partner`** role; profile has `companyName`, `roleTitle` | Add **`partnerKind`**: `coach` \| `gym` \| `clinic` (display + rules only, same role) |
| Member discount | `CoachProfile.discountPercent` (mock e.g. up to 10); `purchaseCarePlanProducts` applies **subscription** discount in mock | Wire **real checkout** + **promo / partner code**; unify **blood test** + **supplement** discount rules |
| Kickback / commission | `PartnerCommissionEntry`, ledger, dashboard copy; mock **%** on orders | Define **rate card** (10% test? 10% supps?); attribute **every** order to `partnerId` + **invite/referral code** |
| Gym doesn’t see labs | N/A | **Consent scope** per link: e.g. `panels: false`, `care_plans: true`, `wearables: optional` — **enforce** on partner client results UI |
| Referral **without** test purchase | N/A | **Attribution model**: (a) **cookie / code** on signup → future purchase pays; (b) **flat CPA** per qualified signup; (c) **only** pay on first paid order — pick one for v1 |

## Recommended v1 rules (simple to explain in ads)

1. **Every linked member** gets **partner’s discount %** on **eligible IMULAB purchases** (tests and/or supplements — define list).
2. **Partner earns X%** on **net** of those attributed orders (after discount, before VAT — finance to define).
3. **Gym default:** member links with **“plans + optional messaging”**; **labs hidden** unless member toggles share (or gym opts in to “performance partner” tier).
4. **Coach default:** can offer **full** scope (subject to consent) — same as today’s mental model.

## Meta ads — one sentence each

- **Coach:** “Give clients blood-informed stacks and recovery context — they save X%, you earn on every order they place through your link.”
- **Gym:** “Member perk + revenue share on IMULAB supplements and testing — no need to see private lab data unless they choose to share.”

Landing page should show: **calculator**, **PDF one-pager**, **signup CTA** → partner onboarding.

## Implementation phases (engineering)

**Phase A — Taxonomy & consent (no new money plumbing)**  
- Add `partnerKind` + gym **default share scope** template.  
- Partner **client results** respects scope (hide panel routes / markers for gym when not shared).

**Phase B — Attribution**  
- Stable **referral code** / deep link: `inviteCode` already on directory profile — extend to **checkout** and **client registration**.  
- Store `referredByPartnerId` (or code) on **client** at link/signup.

**Phase C — Commerce**  
- Single **discount engine** at checkout (Shopify or internal) reading partner **discountPercent** + **eligibility**.  
- Commission ledger entries for **test orders**, **subscription**, **one-off supplement** lines — same `PartnerCommissionEntry` shape, **typed** `source`.

**Phase D — “Referral without test”**  
- If you mean **money without a test:** need explicit rule (CPA vs first supplement order only).  
- If you mean **attribution without test:** Phase B is enough; payout waits until **first qualifying purchase**.

## Already in the repo (useful anchors)

- `CoachProfile.discountPercent` + settings UI (`settings.tsx`).  
- `purchaseCarePlanProducts` + commission push in `mockBackend.ts`.  
- Partner **products** / commission copy (`products.tsx`).  
- Client **link-partner** + **consent** flows.

### Shipped in the Expo client (mock backend)

- **`partnerKind`** on `CoachProfile` / `SessionUser` — editable under **Partner → Settings → Partner type** (Coach / Gym / Clinic).
- **Consent scope `none`** — gym-linked members default to linked-only (no lab markers); partner **client results** and blood APIs respect scope.
- **`CarePlan.panelId` optional** — wellness-only drafts when there is no shared panel; **recommend-plan** / **plan-review** guard panel fetches and navigation params.
- **Plan confirmation without retest** when no panel is linked; retests remain required when a panel exists.
- **Client directory**: **Gyms** filter + `partnerKind` from API (fallback to presets); seed **Northside Strength Co** (`gym@imulab.com` / `GYMNS10`) + **Alex Member** linked with `none` scope.
- **Coach → coach referral (mock):** `CoachProfile.referredByPartnerId` + `partnerJoinedAt`; blood-test commission lines (`blood_test` + `coach_referral_blood_test`) — **3%** referral on blood gross for **365 days** after recruit signup; supplements excluded. See `docs/COACH_REFERRAL_BLOOD_TEST.md`.
- **Next**: real HTTP backend parity, consent-center UX to widen from `none` → shared labs, checkout attribution.

## Docs cross-links

- `docs/ORG_ONBOARDING_COACH_VS_GYM.md` — gym as channel vs org.  
- `PARKING_LOT.md` — park non-MVP features; **this** doc is the **affiliate + gym** north star for the next commercial slice.

## Partner tiers: free “basic” vs paid branding (today vs product goal)

### What the **code** does today

| Plan (`PartnerSubscriptionPlanId`) | Monthly (mock) | Intent |
|-----------------------------------|----------------|--------|
| **`starter`** | **£0** | Core partner workflow: care plans, marketplace recs, commission tracking (`partnerSubscriptionPlans` in `lib/mockDb.ts`). |
| **`coach_pro`** | **£79** | Unlocks capability flags: **own suppliers**, **sell coaching plans**, **`customCheckoutBranding`**, **advanced automation** (`computePartnerCapabilities` in `mockBackend.ts`). Partner **Settings** shows e.g. “Custom checkout branding: Enabled / Locked”. |

So: **yes, you already model “basic for free” vs “paid pro”** — but **“brand the app”** in code today is only **`customCheckoutBranding`** (checkout handoff story), **not** a full white-label client app (logo/colors/splash everywhere).

### Product story you described (fits a simple matrix)

| Tier | Fee | App experience |
|------|-----|----------------|
| **Basic** | **Free** (or low platform fee later) | **IMULAB** branded client app; partner gets directory profile, invites, plans, affiliate/commission as you define. |
| **Branded / Pro** | **Setup + monthly** (your Meta offer) | **Checkout** co-branded (already flagged for Pro) + **roadmap**: themed client experience when linked to that partner (logo strip, accent color, “Powered by IMULAB”). |

**Gyms and coaches** can share the **same two tiers**; optional **gym defaults** (narrower data scope) are independent of branding.

### Build order (if you sell this in ads)

1. **Commercial:** publish **Basic vs Branded** pricing (setup fee optional, monthly clear).  
2. **Engineering:** keep **`starter` / `coach_pro`** or rename to `basic` / `branded` for clarity; implement **real** Stripe/Shopify plan gating.  
3. **Branding v1:** deliver **checkout** branding first (already in capability model).  
4. **Branding v2:** **client app theming** per `linkedPartnerId` (remote config: logo URL, primary color, display name) — **guardrails** so App Store identity stays IMULAB unless you ship separate white-label binaries.

## Legal / compliance (must validate)

- **Discount + commission** copy in ads and in-app (not misleading; clear eligibility).  
- **Health data** processing when gym is partner — **ICO/GDPR** role (processor vs controller) and **contract** with gym.  
- **Financial promotion** rules if discounts are marketed broadly.

---

**Summary:** Treat **gym as a partner variant** with **tighter default data scope**; use the **same plan builder**; unify **discount + attribution + ledger** so Meta story is honest and the app enforces “gyms don’t see labs unless shared.”
