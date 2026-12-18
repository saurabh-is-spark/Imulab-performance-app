# Garmin Backend Contract

Last reviewed: September 18, 2026 (WEAR-01)

## Current enforced behavior

Garmin is **unavailable**. No partner approval, secure authorization/token exchange, authenticated ingestion, or normalized data sync has been verified in this implementation. The backend and client catalog advertise `partner_pending`, `hidden`, `requiresPartnerApproval: true`, and `false` for every Garmin capability. The description and rollout note explain the missing readiness. Native provider behavior is unchanged.

`GARMIN_PRODUCTION_READY=true`, `GARMIN_PULL_CALLBACKS=true`, public rollout flags, credentials, and tester allowlists cannot enable Garmin. Re-enabling it requires implementing and reviewing the later WEAR tickets; an environment flag is insufficient.

| Surface | WEAR-01 behavior |
|---|---|
| OAuth start and completion | HTTP 503 with a fixed unavailable error; no authorization URL, state creation, account link, or successful sync. Any supplied code/state is rejected. |
| Browser OAuth callback | HTTP 503; no redirect, HTML/JavaScript response, or reflected authorization code. Every `appRedirect` destination is rejected. |
| Ping and push webhooks | HTTP 503 before body parsing; no acknowledgement of acceptance, persistence, queueing, or outbound request. |
| Callback destinations | Empty trust set: reject all destinations, including public vendor-looking hosts, arbitrary hosts, private/loopback/link-local IPv4 and IPv6, URL credentials, malformed URLs, and non-HTTP schemes. No DNS lookup, redirect following, or callback fetch occurs. |
| Queue worker | Inert; it neither dequeues existing events nor fetches, normalizes, or marks sync healthy. Existing memory-only jobs are not made durable by this ticket. |
| Client insight | `connection: null`, `metrics: []`, and the unavailable provider definition, even if a legacy synthetic account link exists. |
| Sync status | Garmin reports `degraded` with a fixed explanatory `lastErrorMessage` and no successful-sync timestamp. This uses the existing state union; it does not imply a previous verified connection. |
| Cycle summary | `connected: false`, `activeApis: []`, `cycleSummary: null`; old or unverified cycle records are not exposed. |
| WEAR client screens | Explicit unavailable copy; browser launch and the hardcoded test-code completion button are removed. Admin excludes Garmin snapshots and cannot display stale live catalog flags. |
| Cycle insight service | Skips the unverified Garmin transport; uses a selected native source or clearly identifies manual profile data. |

HTTP 503 error body:

```json
{
  "error": "Garmin is unavailable. Partner approval, secure account authorization, and verified data sync are not yet established."
}
```

No shared router, provider, API facade, types, package/config, or migration file is changed by WEAR-01. Existing routes already dispatch to these handlers.

## Initial TL integration specification — historical submission

TL accepted WEAR-01 at `ef43be0` with shared safeguards `ac5c491`, recorded in `b93b28f:docs/technical-lead/sprint/INTEGRATION_REVIEW.md`. The shared stale-record, no-fallback, lifecycle and cycle checks passed according to that integration record. This worktree has not merged the integration branch. The requests below preserve the original handoff; they are not outstanding WEAR-01 rejection criteria. Future DTO/auth/CI work remains subject to its own ticket and contract gates.

1. `services/providers/mockBackend.ts`: prevent stale Garmin records from bypassing the catalog gate. In `getWearableInsightForClient` / `buildWearableInsight`, return `connection: null` and `metrics: []` for unavailable Garmin and never call `seedWearableMetrics` for it. In `getWearableSyncStatusesForClient`, return `degraded` plus the unavailable reason and no success timestamps regardless of a seeded connection. In `getWearableAdminSnapshots`, omit Garmin metrics/link claims. Reject Garmin OAuth start, complete, and direct connect explicitly with the unavailable reason; do not synthesize a state, pending exchange, external ID, or authorization URL. The catalog change already prevents a fresh mock Garmin connection, but these old-record and direct-call cases remain.
2. `services/providers/hybridBackend.ts`: for Garmin, route catalog, insight, connect/disconnect, OAuth, sync, and admin reads to HTTP without mock fallback. In particular, insight/admin currently inherit mock methods through `...mock`, and OAuth/sync failures currently fall back. Preserve the HTTP failure/unavailable result. Broader hybrid removal belongs to CORE-07.
3. `services/api.ts`: guard the direct Garmin cycle API with the same verified capability gate, and preserve unavailable/auth failures. The owned cycle consumer now skips the call, but the shared exported transport remains callable. Trusted session transport remains CORE-07/TL work.
4. `lib/types.ts` and provider mapping, if demo wearable data is retained: distinguish synthetic from observed provenance, enforce that distinction in every consumer, and isolate synthetic seeds from strict live mode. Until this contract is agreed, omit unverified Garmin metrics rather than assigning observed provenance. Native mock seed data and general live/mock selection are outside the applied WEAR changes.
5. Environment examples: mark Garmin enable/pull flags ineffective during this hold; do not instruct operators to enable them after approval alone. Remove duplicate Garmin entries as part of TL's config edit. No config or secret values were read or changed by WEAR.
6. Package/CI integration: register the focused commands below in the agreed release check. TL review is also required for the owned catalog/flag and callback-policy changes.

Requested integration fixtures: an existing synthetic Garmin link with metrics; forced enabled/pilot flags and tester allowlist; arbitrary code through mock and hybrid methods; HTTP 503/outage with mock fallback available; seeded healthy Garmin sync; direct cycle export; strict live mode with no synthetic metric provenance. They must all remain unavailable with no observed metrics or successful connection. WEAR's 11 tests cover owned handlers, catalogs, worker and cycle consumer; subsequent shared-provider verification belongs to the TL integration record above and was not rerun in this documentation review.

## Local verification and handoff

Branch: `codex/sprint-wearables`; starting commit: `a6f4acf`. The scoped implementation commit is supplied in the task handoff. The later TL documentation baseline `e13fc78` was read as reference only; no reset, rebase or merge was performed.

Run from the repository root:

```sh
node --test imulab-backend/test/wearables/wear-01.test.mjs
node --test imulab-client/test/wearables/wear-01.test.mjs
npm --prefix imulab-backend run check
```

Client tests use the existing TypeScript dev dependency. During local verification a temporary `imulab-client/node_modules` symlink reused the original checkout's installed dependencies and was removed after checks; no packages or lockfiles were changed.

Results: 7 backend regressions and 4 client regressions passed; backend `check` passed; targeted ESLint passed for all changed client source and its test. Outbound transport is stubbed or prohibited; no live vendor calls or services were activated. Browser/private callback cases, forced flags, old synthetic link/cycle records, worker inactivity, catalog agreement, manual fallback, and selected native cycle continuity are covered.

Full client TypeScript check still reports the three audited baseline errors: duplicate style in `app/(protected)/(client)/panel/[id].tsx:1535`, missing `TrendPoint` in `app/(protected)/(partner)/clients/client-results.tsx:275`, and duplicate key in `lib/markerSystems.ts:109`. No WEAR type errors were reported. No device/UI launch was performed.

Changed runtime files:

- Backend: `src/garmin.mjs`, `src/store.mjs`, `src/wearables/garminReadiness.mjs`, `src/handlers/garminAuthHandlers.mjs`, `src/handlers/garminWebhookHandlers.mjs`, `src/handlers/wearableHandlers.mjs`, `src/workers/garminQueueWorker.mjs`.
- Client: `lib/wearableProviders.ts`, `services/cycleInsights.ts`, `app/(protected)/(client)/device-health.tsx`, `app/(protected)/(client)/garmin-debug.tsx`, `app/(protected)/(admin)/wearables.tsx`.
- Evidence/docs: `test/wearables/wear-01.test.mjs` in each package, this contract, and `docs/garmin-integration-plan.md`.

Acceptance in owned surfaces: no synthetic Garmin observations; no arbitrary-code connection; all untrusted/private destinations rejected; missing readiness explicit. TL has now accepted WEAR-01 together with the shared provider safeguards. Later OAuth, authenticated ingestion, durable queue, normalization, revocation and physical-device verification remain separate tickets.

## TL-02 draft.1 review — historical, superseded by draft.2 review

Reviewed `docs/technical-lead/sprint/CONTRACTS.md` version `0.1.0-draft.1` and its `contract-fixtures.json` read-only in the canonical checkout. No candidate DTO was integrated into runtime.

The proposed separation of authorization, ingestion and freshness is suitable. Keep SDNN and RMSSD distinct, require explicit unit/method/period metadata, preserve source revisions, and keep cycle consent separate from activity consent. The `hrv-method-mismatch`, `missing-is-not-zero`, and `unavailable-is-not-empty` cases describe appropriate boundaries.

Resolve these points before freezing the wearable boundary:

1. Define a required provenance discriminator independently from provider identity: observed, manually entered, derived/estimated, or synthetic. A Garmin-named synthetic fixture must remain synthetic. `provider: "synthetic"` in the example is useful as a fixture but cannot replace provenance on each record. Event ID alone does not prove observation. Derived values need source-record references and derivation/version; synthetic data cannot become observed through serialization, aggregation or fallback.
2. Permit `observedAt: null` for `not_measured`, unsupported or unknown-time values. The current missing-value example supplies an observation timestamp despite `value: null` and `missingReason: "not_measured"`; define whether that time is a measurement or merely the expected period end. Do not fabricate observation time from ingest time. Define `receivedAt` as trusted server receipt, keep source timestamps separate, and handle late/corrected data without overwriting observation identity.
3. Define a versioned metric/method/unit registry, source precision, aggregation semantics and explicit time boundaries (including overnight/DST periods). Matching units alone cannot permit HRV series merging. Unknown methods/units cannot silently inherit another source's meaning. A vendor's daily aggregate is different from an individual sample even if both use milliseconds.
4. Define unavailable capability state separately from a supported metric with no observations. A disabled provider must report capability unavailable; a supported missing measurement may use `availability: missing`, `value: null`, and a reason. `stale` needs the named freshness policy and original observation time; zero remains a measured numeric value. No empty collection should conceal an outage.
5. Version the legacy adapters explicitly. WEAR-01 currently uses existing `partner_pending`/`hidden` catalog fields, `degraded` sync with a reason, and the legacy string error envelope. The cycle DTO has only `connected: false`/`cycleSummary: null`; TL must add explicit availability or an unavailable error when adapting the shared transport. The candidate `CAPABILITY_UNAVAILABLE` error should be non-retryable for this implementation hold; ordinary dependency outages may be retryable under a separate policy.

Suggested candidate fixtures: Garmin provider + synthetic provenance must never display as observed; missing sample has no fabricated observed timestamp; derived cycle day remains derived; null differs from a measured zero; stale values retain original timestamps; unavailable provider bypasses neither HTTP failure nor consent; same HRV unit with different methods/period semantics stays separate; late correction references a prior source revision. These are review requests, not newly implemented WEAR-02/05 scope.

## TL-02 draft.2 review — acknowledged with two clarifications

Reviewed immutable commit `b93b28f`, candidate `0.1.0-draft.2`: `CONTRACTS.md` section 5 and common/API conventions, `TL-02_RECONCILIATION.md` sections 1/5/9, `contract-fixtures.json`, and the wearable case in `contract-review-cases.json`. Reviewed read-only; no draft DTO, runtime adapter, OAuth lifecycle or ingest work is introduced.

Acknowledged mappings:

- Provider-independent `provenance.kind` distinguishes observed/manual/derived/synthetic; derived input record revisions and method version are required, and manual data retains author/source.
- `observedAt` may be null with an explicit reason. Receipt time and interval boundaries cannot substitute for observation time. The missing-measurement example now correctly has null observation time and synthetic provenance.
- Metric/method/unit and interval compatibility must be defined before use. SDNN/RMSSD stay separate; missing values differ from zero. An approved freshness policy is required before a fresh/healthy claim.
- Provider capability availability is separate from measurement availability. Garmin remains unavailable despite flags, old links or codes. Disabled routes may uniformly reject before credentials/body parsing; enabled routes require the appropriate human/service authority and exact cycle selector.
- Existing held DTOs and string errors remain explicit legacy projections. A future structured/versioned adapter is required; draft.2 does not silently replace wire shapes or authorize integration.

Two concrete differences remain for TL clarification before the wearable mapping is treated as fully agreed:

1. **Synthetic provenance through derivation and inconsistent fields.** Reconciliation forbids changing a provider label to make synthetic data live, but does not define the result of an aggregate/derived record with synthetic inputs. For example, averaging one observed and one synthetic Garmin record must not yield an eligible live `derived` value. Specify that any contributing synthetic input keeps the output synthetic (while retaining derivation method/version/input references), or an equivalent mandatory synthetic-origin discriminator that live projections reject. Also reject contradictory direct provenance such as `kind: observed` with `manual: true` rather than choosing one field silently. Add explicit positive/negative fixture inputs for a Garmin-labelled synthetic record, a mixed observed/synthetic aggregate, and conflicting manual/provenance fields. These cases are absent from the reviewed wearable fixtures.
2. **Source revision versus internal revision.** Section 5 says late/corrected records preserve source identity/revision, but `WearableSummary` lists only `sourceRecordId` and internal `revision`; the open-ended provenance object does not name the vendor revision field or input-reference shape. Define an explicit opaque `sourceRevision` location with a null/unknown policy, distinct from internal revision, and pin derived references to exact internal record revisions. Preserve source revisions without lexical ordering; the approved adapter establishes ordering or leaves it unresolved. Add a fixture where vendor revision `vendor-r2` maps to a different internal revision, plus an unknown-order correction, proving neither value is substituted for the other.

The unknown-time, HRV-method-mismatch, missing-versus-zero and unavailable-versus-empty cases were reviewed. Their `BLOCKED_DRIVER_BINDING` status correctly remains descriptive rather than passing runtime evidence. Registry entries, aggregation/period precision, vendor-specific semantics and freshness thresholds must still be approved before each metric is exposed; no guessed defaults are requested for this unavailable integration.

Disposition: the main draft.2 provenance/time/capability direction is acknowledged, with the two concrete clarifications above pending. This does not reopen accepted WEAR-01, freeze TL-02, or activate Garmin. Verification for this follow-up consists of immutable document/fixture review, JSON parsing and `git diff --check`; runtime tests are not rerun for a documentation-only change.

## TL-03 Garmin prerequisites — no activation authorized

Evidence available: the repository has a prototype OAuth URL builder, placeholder environment-example credentials, planned API names, memory-only maps/queue and historical design documents. TL's `TL-01_INVENTORY.md` reports placeholder local credentials and false readiness/pull flags; `TL-03_VENDOR_REGISTER.md` records V-02 Garmin as unavailable. These are repository/inventory observations, not Garmin partner approval, an approved protocol, a successful token exchange, or permission to access any real account. WEAR did not read secret values or inspect a live Garmin account.

Minimum approved inputs for a later separately authorized integration:

- Named Garmin program/account owner and documented IMULAB application/partner approval for the intended environment and use; exact approved API products/scopes, commercial/consent/attribution constraints, and approved test accounts.
- Current partner-issued API and authorization specifications, versions and approved authorization/token/revocation endpoints; exact protocol, state/redirect binding, expiry/replay, refresh and deregistration requirements. Do not infer OAuth version or exchange behavior from the scaffold.
- Sandbox application identifiers and credentials provisioned through the agreed server secret store, with access/rotation ownership. Never place provider secrets in Expo public variables, fixture files, logs or client responses.
- Registered exact server callback and app redirect destinations, allowed schemes/hosts/ports/paths, environment separation and owner approval. Any fetch allowlist must come from approved callback specifications, not from user payloads or guessed Garmin domain suffixes.
- Vendor-supported webhook authenticity/replay rules and fixtures; callback authentication, DNS/private-address handling, redirect policy, request/response size/time limits and content types. Approval of a hostname alone is insufficient to authorize arbitrary callback fetching.
- Approved summary payload examples covering supported metric/method/unit/time semantics, external account identity, corrections, duplicates, retries, rate limits and deregistration. Synthetic local fixtures remain clearly identified.
- CORE/TL decisions for trusted actors, token storage, transactional event/queue persistence, consent and revocation/retention, plus an explicitly authorized sandbox verification plan and acceptance evidence before any production-ready claim.

None of these inputs is claimed complete by WEAR-01. The implementation hold remains in place; this review does not authorize OAuth/ingestion development, vendor calls or provider activation.

## Historical future design — not an implemented contract

Everything below is the earlier proposed integration design. Its success responses, vendor protocol examples and product assumptions are not evidence of available functionality or current Garmin approval. The WEAR-01 behavior above takes precedence. Vendor details must be revalidated against approved inputs before later tickets enable any path.

This contract is designed to fit the current IMULAB mobile client and keep phase 1 limited to Garmin `Activity API`.

## Scope

Phase 1 includes:

- Garmin OAuth account link
- Activity API ingest
- normalized activity summaries
- normalized activity details
- sync diagnostics
- Garmin attribution preservation

Phase 1 excludes:

- raw FIT file parsing
- Training API write-back
- Courses API write-back
- Health API ingest
- Women's Health API ingest

## App-Facing Backend Endpoints

These are the routes the current IMULAB app should call.

### `POST /clients/:clientId/wearables/garmin/oauth/start`

Purpose:

- begin Garmin Connect authorization
- create a short-lived state record on the backend

Request:

```json
{
  "redirectUri": "imulab://wearables/garmin/callback",
  "requestedApis": ["activity_api"]
}
```

Response:

```json
{
  "provider": "garmin",
  "authorizationUrl": "https://connect.garmin.com/oauthConfirm?...",
  "state": "wearable-oauth-state-123",
  "redirectUri": "imulab://wearables/garmin/callback",
  "requestedApis": ["activity_api"],
  "expiresAt": "2026-03-05T18:00:00.000Z"
}
```

### `POST /clients/:clientId/wearables/garmin/oauth/complete`

Purpose:

- complete the OAuth exchange
- persist Garmin linkage
- return current IMULAB Garmin connection state

Request:

```json
{
  "state": "wearable-oauth-state-123",
  "code": "garmin-auth-code"
}
```

Error request example:

```json
{
  "state": "wearable-oauth-state-123",
  "error": "access_denied",
  "errorDescription": "User cancelled Garmin authorization."
}
```

Response:

```json
{
  "provider": "garmin",
  "status": "connected",
  "message": "Garmin connected."
}
```

### `GET /clients/:clientId/wearables/sync-status`

Purpose:

- return provider-level sync health for app and admin surfaces

Response:

```json
[
  {
    "clientId": "client-123",
    "provider": "garmin",
    "state": "healthy",
    "notificationMode": "ping",
    "lastEventAt": "2026-03-04T18:04:22.000Z",
    "lastSuccessAt": "2026-03-04T18:04:25.000Z"
  }
]
```

## Garmin-Facing Backend Endpoints

These endpoints are for Garmin, not for the mobile app.

### `POST /integrations/garmin/webhooks/ping`

Purpose:

- receive Garmin Ping notifications
- acknowledge quickly
- enqueue callback fetch work

Rules:

- always return `200 OK` fast
- never hold the request open while pulling callback URLs

Response:

```json
{
  "accepted": true,
  "provider": "garmin",
  "transport": "ping",
  "receivedAt": "2026-03-04T18:05:10.000Z",
  "queuedCount": 2
}
```

### `POST /integrations/garmin/webhooks/push`

Purpose:

- receive Garmin Push notifications where Garmin sends the data directly

Rules:

- same `200 OK` immediately rule
- store raw event first, normalize after

Response:

```json
{
  "accepted": true,
  "provider": "garmin",
  "transport": "push",
  "receivedAt": "2026-03-04T18:05:10.000Z",
  "queuedCount": 1
}
```

## Phase 1 Garmin Ping Payload Shape

IMULAB phase 1 should support these Garmin summary lists:

- `activities`
- `activityDetails`
- `activityFiles`
- `moveIQActivities`
- `manuallyUpdatedActivities`

Practical rule:

- ingest `activities` and `activityDetails`
- record `activityFiles` metadata but do not parse files in phase 1
- ignore `moveIQActivities` for score logic initially

Example ping payload:

```json
{
  "activities": [
    {
      "userId": "garmin-user-1",
      "callbackURL": "https://apis.garmin.com/wellness-api/rest/activities?...",
      "summaryId": "EXAMPLE_12345"
    }
  ],
  "activityDetails": [
    {
      "userId": "garmin-user-1",
      "callbackURL": "https://apis.garmin.com/wellness-api/rest/activityDetails?...",
      "summaryId": "EXAMPLE_12345"
    }
  ]
}
```

## Normalized IMULAB Data Model

Phase 1 tables or collections:

### `garmin_account_links`

- `id`
- `client_id`
- `provider`
- `garmin_user_id`
- `external_user_id`
- `connected_at`
- `disconnected_at`
- `last_synced_at`
- `active_apis`
- `primary_device_name`
- `consent_version`

### `garmin_sync_cursors`

- `client_id`
- `summary_type`
- `last_upload_start_time_in_seconds`
- `last_upload_end_time_in_seconds`
- `last_summary_id`
- `last_success_at`
- `last_error_at`

### `garmin_raw_events`

- `id`
- `client_id`
- `transport`
- `summary_type`
- `received_at`
- `payload_json`
- `processing_state`
- `processing_error`

### `garmin_activity_summaries`

- `id`
- `client_id`
- `garmin_activity_id`
- `summary_id`
- `activity_type`
- `activity_name`
- `device_name`
- `started_at`
- `duration_seconds`
- `distance_meters`
- `active_kilocalories`
- `average_heart_rate_bpm`
- `max_heart_rate_bpm`
- `average_speed_meters_per_second`
- `source_manual`
- `attribution_text`
- `raw_event_id`

### `garmin_activity_details`

- `id`
- `client_id`
- `garmin_activity_id`
- `summary_id`
- `start_time_in_seconds`
- `duration_seconds`
- `avg_speed_meters_per_second`
- `max_speed_meters_per_second`
- `avg_heart_rate_bpm`
- `max_heart_rate_bpm`
- `max_motion_intensity`
- `raw_event_id`

### `wearable_sync_status`

- `client_id`
- `provider`
- `state`
- `notification_mode`
- `last_event_at`
- `last_success_at`
- `last_error_at`
- `last_error_message`

## Internal Worker Flow

### Ping flow

1. Garmin sends ping
2. backend stores raw event
3. backend returns `200 OK`
4. background worker fetches Garmin callback URL
5. fetched Garmin data is normalized into IMULAB tables
6. sync status is updated

### Push flow

1. Garmin sends push payload
2. backend stores raw event
3. backend returns `200 OK`
4. background worker normalizes payload directly
5. sync status is updated

## Read Model For IMULAB

The app should not consume Garmin raw payloads directly.

Create a read model that combines:

- Garmin account link
- sync status
- latest activity summaries
- latest activity details
- device model attribution

This read model can then feed:

- customer results context
- customer performance timeline
- partner dashboard summaries
- coach review screens

## Training API Extension

Once Garmin confirms commercial terms, add:

### `POST /partners/:partnerId/clients/:clientId/wearables/garmin/training/workouts`

Purpose:

- create a Garmin workout from an IMULAB coach plan

### `POST /partners/:partnerId/clients/:clientId/wearables/garmin/training/schedules`

Purpose:

- schedule an existing Garmin workout to a date

Store:

- outgoing Garmin workout id
- outgoing Garmin schedule id
- source care plan id
- sync status

## Courses API Extension

Later route:

### `POST /partners/:partnerId/clients/:clientId/wearables/garmin/courses`

Purpose:

- push a walking, running, or cycling route into Garmin Connect

Do not add this before the training push flow is proven.

## Health API Extension

Only add after Garmin confirms cost and terms.

When enabled, extend the contract with:

- `dailies`
- `sleeps`
- `stressDetails`
- `userMetrics`
- `hrv`
- `healthSnapshot`

Those summaries should normalize into a separate Garmin health table, not into the current generic mobile-only Apple Health model.

## Attribution Rules

If Garmin-derived data affects:

- app screens
- charts
- PDFs
- clinician reports
- AI-derived insight blocks

the read model must carry attribution text and device model so the renderer can keep Garmin visible.

Minimum rule:

- every Garmin-derived view needs visible Garmin attribution
- every export that includes Garmin data needs attribution preserved

## Phase 1 Non-Negotiables

Before production review, the backend must support:

1. two real Garmin users
2. permission-aware linking
3. deregistration handling
4. ping or push processing
5. async `200 OK` handling within 30 seconds
6. sync diagnostics visible to admin
7. attribution-preserving outputs
