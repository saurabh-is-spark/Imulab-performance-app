# COACH-02 relationship and grant proposal

Status: **historical draft, superseded by [COACH-02-FROZEN.md](COACH-02-FROZEN.md)**. The frozen 1.0.0 integration uses `frozen-fixtures.mjs`; `grants.fixtures.mjs` retains the original draft examples solely for historical integrity checks. Optional expiry, single-effective-grant suggestions and old field names below are not the accepted contract. The shared final semantics govern dispatch admission and athlete self-response. No route, provider, shared type, database, migration, or runtime policy is changed. Historical baseline: `a6f4acf`.

## Proposed records

- Relationship: immutable `id`, `athleteId`, `recipientId`, state (`request`, `approved`, `rejected`, `revoked`), version, requester actor/time, decision actor/time, optional expiry, and revocation actor/time. A recipient can be a coach or an expert; TL must map capabilities to existing roles without adding a role implicitly.
- Grant: immutable `id`, relationship reference, athlete/recipient IDs, one resource (`blood`, `wearable`, `plan`, `mental`), `read` action, state (`approved` or `revoked`), version, approving athlete/time, expiry and revocation actor/time, and a resource-specific scope. Missing grant means deny. A grant cannot authorize its own creation.
- Actor: trusted server subject, role and capabilities from CORE. Fixture actor references stand for authenticated contexts, never request-body claims. Client-supplied actor IDs, recipient path IDs, roster assignment, subscription and booking are not identity or permission evidence.
- Requested scopes belong to the request until the athlete explicitly approves each one. Relationship approval alone creates zero grants. Approval may atomically create only the scopes the athlete selected. `blood: none` does not imply permission for plans, wearables or mental data.

All timestamps are UTC instants; evaluation uses server time. A grant is effective from `approvedAt` inclusive until `expiresAt` exclusive, subject to an approved, unexpired, non-revoked relationship. Invalid dates, unknown states/actions/resources, contradictory approval/revocation fields and unresolved scopes fail closed. Relationship expiry ends every linked grant; an expired individual grant leaves other grants unchanged. Expiry is a validity condition, not a fifth relationship state.

## State transitions and authority

| Current state | Command / actor | Result |
|---|---|---|
| Absent | Request / authenticated athlete for self, or eligible recipient for self | `request`, no data access |
| `request` | Approve / owning athlete | `approved`; no implied grants |
| `request` | Reject / owning athlete | `rejected`; no grants |
| `request` or `approved` | Revoke / owning athlete or the same recipient relinquishing access | `revoked`; all linked grants ineffective |
| `approved` | Grant/restrict a selected resource / owning athlete | Versioned scope for that resource only |
| `approved` | Revoke one grant / owning athlete or same recipient | That grant `revoked`; other resources unchanged |
| `rejected` or `revoked` | Approve, grant, or replay old approval | Deny; new consent needs a new request and explicit approval |
| Any | Approve/grant / other athlete, coach, expert, or roster administrator | Deny |

Repeat requests/decisions with the same actor, idempotency key and payload return the original outcome without duplicate grants or audit events. Reuse with a different payload and stale `expectedVersion` fail with a conflict. Revoke checks current state transactionally and never revives an older grant. New consent gets a new grant identity/version; existing audit history is immutable. CORE/TL will settle HTTP codes and idempotency storage. The fixtures use semantic `allow`, `deny`, `conflict`, and `idempotent` outcomes rather than inventing route contracts.

## Independent resource scopes

| Resource | Proposed scope | Constraints |
|---|---|---|
| Blood | Existing `full_panel`, `systems`, `markers`, `none`, plus optional `panelId` | Panel restriction is always intersected with marker filtering; never bypassed by list/detail/export paths. |
| Wearable | Explicit metric keys | One metric grant cannot expose another metric, raw samples, cycle data, provider credentials or connection metadata. |
| Plan | Explicit plan IDs | Reading a plan never authorizes editing/sending or reading embedded blood/wearable/mental evidence. Evidence requires its own effective grant or is redacted. |
| Mental | Explicit summary fields | Progress summaries do not imply raw check-ins, free text, goals or programme notes. Booking an expert gives no mental access. |

Blood scope preserves the existing `panelId`, `systems`, `markerIds`, and `markerNames` selections. An exact marker ID refers only to that marker; it does not grant same-name markers in other panels. Display names must be resolved to unambiguous canonical analyte keys by LAB/TL; unknown or ambiguous names fail closed. Do not merge active and total B12 or use fuzzy/prefix matching. `markerKeys` in fixtures illustrates the proposed canonical resolution and requires a shared DTO decision; it is not added to `DataShareScope` here.

System membership must come from LAB's canonical mapping, not a caller-provided `marker.system`. Unknown/missing mappings and empty selector lists select no markers. Explicit marker IDs/keys in the same `markers` scope form a union, intersected with the optional panel restriction. Independent resource grants never form a union across resource kinds. TL should choose replacement semantics for one effective grant per relationship/resource, so a wider historical grant cannot defeat a later restriction.

## Read and revoke boundary

Evaluate the trusted actor, athlete ownership, exact recipient, relationship validity, resource grant validity, action, and scope on every protected read. The two-athlete/two-coach examples must apply to list, direct detail, global/alternate routes, export, AI context and aggregate metrics. A recipient must not infer unshared markers from scores, counts, commentary or plan evidence. Route error/empty responses may conceal existence per CORE policy, but denied fields must never be returned.

After committed revoke, every new read denies the affected scope. Client query/cache keys must include actor, athlete and grant version; invalidation clears visible details, charts, exports, drafts derived from revoked inputs and outstanding request results. Logout/account switch also clears those views. Revocation cannot retract a file already downloaded; new exports and queued server reads must reauthorize. Relationship membership and booking remain independent records when a single grant is revoked.

## Shared integration request for TL

1. Accept actor/recipient identifiers, recipient capabilities, record versions, timestamps, idempotency and safe error semantics with CORE and EXPERIENCE.
2. Integrate accepted shared DTOs into `lib/types.ts`, `services/contracts.ts`, `services/api.ts`, and all providers. Replace the existing comment that `none` implies plan sharing; legacy blood consent must never be upgraded into wearable/plan/mental permission.
3. Agree with LAB on canonical marker/system projection, names/IDs migration, and panel restrictions. Existing backend `panelHandlers.mjs` does not enforce `scope.panelId` and its system check relies on a missing marker field; preserve these regression cases for COACH-04/TL integration.
4. Define repository transactions, grant version checks, audit events and migration registration with CORE. Keep revocation tombstones and prevent backfill/reseed from restoring withdrawn consent.
5. Wire domain routes centrally and apply authorization to alternate result routes, derived fields, exports and AI context. ATHLETE/WEAR/EXPERIENCE consumers need the same grant semantics.

These are pending integration requirements, not applied changes. COACH-03/04 runtime work remains deferred until TL-02 and trusted actor/store prerequisites are accepted.

## Local check

From repository root: `node imulab-backend/test/coach/check-fixtures.mjs`. This has no dependencies, network, persistence or vendor calls. Read and mutation cases are portable expectations for future CORE/COACH/QA adapter tests; a passing integrity check is not proof that today's APIs enforce them.
