# Garmin Integration Plan

Last reviewed: September 18, 2026 (WEAR-01 status)

## Current availability

Garmin is unavailable. WEAR-01 removes the scaffold's flag-driven connection success, browser test-code action, unsigned ingestion and unrestricted callback fetch. Client/backend catalogs advertise no verified Garmin capabilities. All OAuth/browser callbacks and ping/push requests return HTTP 503, and the queue worker is inert. Environment flags cannot lift this hold.

The owned Garmin views and cycle consumer suppress unverified records. Shared mock/hybrid provider and API transport hardening remains a TL integration dependency. See `garmin-backend-contract.md` for the exact unapplied specification, acceptance evidence and changed-file inventory.

The remainder is a historical future plan, not a readiness claim. Protocol, commercial, product and branding details require approved vendor evidence under TL-03 before implementation. WEAR-02 through WEAR-06 cover later authorization, event validation, durable ingestion, normalization and revocation. Native physical-device verification remains WEAR-07. No live vendor service was activated for WEAR-01.

See also:

- `docs/garmin-backend-contract.md`

## Recommendation

Build Garmin support in phases:

1. `Activity API`
2. `Training API`
3. `Courses API`
4. `Health API`
5. `Women's Health API`

This order keeps IMULAB commercially flexible. It gives a credible Garmin story without forcing an early commitment to Health API licensing.

## Why This Order

`Activity API` and `Training API` are the best first fit for IMULAB.

- `Activity API` gives real completed workout data and device context.
- `Training API` allows IMULAB to push structured workouts and workout schedules back into Garmin Connect.
- `Courses API` is useful later for route-based plans, but it is not core to the initial blood plus wearable loop.
- `Health API` is highly valuable, but Garmin's public documentation explicitly says commercial use requires a license fee.
- `Women's Health API` should remain an explicit opt-in layer with separate consent and product framing.

## Product Positioning

IMULAB should position Garmin as:

- wearable-derived training context
- adherence and recovery context
- coach-delivered actions back to the device

Do not position Garmin integration as the foundation of IMULAB's blood workflow. The blood workflow should remain valid without Garmin.

## Phase Detail

### Phase 1: Activity Import

Use `Activity API` to ingest:

- activity summaries
- activity details

Use this for:

- training consistency
- workout load context
- session history beside blood results
- retest timing informed by real training behavior

Avoid raw activity files in phase 1. Garmin only exposes those through ping callbacks, they are download-once, and they expire quickly.

### Phase 2: Training Push

Use `Training API` to push:

- structured workouts
- workout schedules

Use this for:

- biomarker-informed recovery sessions
- deload blocks
- return-to-training plans
- yoga, pilates, and mobility sessions
- scheduled coach interventions

This is the strongest differentiator. It moves IMULAB from insight to action.

### Phase 3: Courses

Use `Courses API` for:

- walking routes
- run routes
- cycling routes
- event prep or return-to-play route plans

This is useful, but not required to validate Garmin as a partner.

### Phase 4: Health Import

Use `Health API` only once commercial terms are clear.

Potential value:

- sleep
- resting heart rate
- HRV
- stress
- pulse ox
- respiration
- VO2 max
- body composition
- skin temperature
- health snapshot

This layer makes the biomarker interpretation much stronger, but it likely carries the highest fee risk.

### Phase 5: Women's Health

Use `Women's Health API` only with explicit consent and separate privacy review.

Potential value:

- female athlete performance context
- ferritin and iron interpretation context
- training schedule context

This should never be silently enabled.

## Backend Architecture

Garmin Connect APIs are server-to-server. The mobile app must not call Garmin APIs directly.

Required backend components:

1. OAuth service
2. token store
3. user permission and deregistration handlers
4. ping or push notification endpoints
5. async pull workers for callback URLs
6. normalization pipeline into IMULAB wearable tables
7. sync diagnostics and error tracking
8. attribution-aware export layer

Recommended ingest pattern:

1. Garmin sends ping or push event
2. IMULAB acknowledges immediately with HTTP 200
3. background worker pulls or stores payload
4. data is normalized into IMULAB summaries
5. blood results and Garmin data are correlated in read models

## Current App Hook Points

The mobile client now includes reserved interfaces for:

- provider feature flags
- cloud OAuth session start and completion
- per-client sync status
- provider-specific policy and attribution metadata

These hooks are in place so Garmin can be added without rewriting the customer or admin screens again.

## Branding and Attribution

Garmin's branding guidance is stricter than a normal integration.

If Garmin device-sourced data appears in:

- dashboards
- detailed result views
- historical views
- PDFs
- shared exports
- AI-derived or combined insights

Garmin attribution must remain visible.

Implication for IMULAB:

- Garmin-derived data in PDFs needs attribution on every page where it appears
- combined blood plus Garmin insight blocks must identify Garmin as a contributing data source
- exported reports and downstream partner systems must preserve attribution

## Commercial Strategy

If the goal is to avoid a licensing fee where possible:

1. start by asking Garmin for `Activity API`, `Training API`, and `Courses API`
2. keep `Health API` as an optional second negotiation
3. continue using Apple Health and Health Connect for general mobile health context in the meantime

This gives IMULAB a Garmin partnership story without making the project depend on Health API terms on day one.

## Questions To Put To Garmin

1. Are `Activity API`, `Training API`, and `Courses API` available to IMULAB without a recurring commercial license fee?
2. Does `Health API` require a commercial license fee for IMULAB's intended use case?
3. Can IMULAB start with activity and training permissions and add health permissions later to the same production app?
4. Which attribution wording does Garmin want preserved inside exported clinical or coaching PDFs?
5. Are there UK-specific launch considerations for a blood plus wearable integration partner?
