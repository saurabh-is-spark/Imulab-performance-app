# CORE-06, LAB-04 and LAB-05 candidate, 2 November 2026

Branch `claude/core06-lab`, from `claude/integration` at `98fc662`. Local scope only: disposable PostgreSQL 17.6, synthetic provider, synthetic callback bodies shaped from Alderley's published fields. Nothing here has touched staging, Alderley, a credential or a phone. Status: QA ACCEPT WITH CONDITIONS (2 November); fixes applied and re-verified; recorded for TL acceptance at local scope.

## What was built

**CORE-06, deny-by-default across the API.** `src/routes/table.mjs` lists every route the application server will answer, each classified `public` (health only), `protected` (session plus a registered policy), `service` (integration credential, never a user credential) or `unavailable`. `src/application.mjs` matches the table before any handler: unknown path 404 `NOT_FOUND`; known path, wrong method 405 with `Allow`; path whose routes are all unavailable 503 `CAPABILITY_UNAVAILABLE` for any method and any caller; `unavailable` routes name the ticket that replaces them. Every prototype route (`/panels`, `/users`, partners, admin, catalog, wearables, AI, care plans, consent, Garmin) is classified unavailable, so no prototype handler or the JSON file store is reachable through the reviewed server. Refusals touch no database.

**Own blood results.** `GET /clients/:clientId/panels` and `/clients/:clientId/panels/:panelId` for the athlete's own samples (`src/auth/bloodPolicy.mjs`, `src/auth/applicationBlood.mjs`, `src/handlers/bloodHandlers.mjs`). Requires role `client` and capability `blood.read` (granted like `profile.read`, deny by default). The route's client identifier must equal the authenticated subject; another athlete's identifier, an unknown panel, or a panel owned by someone else all answer 404. Samples are found by the subject's own `client_id`; markers only through a sample that subject owns (`owner_client_id` join). A query string is refused. The response is the existing Panel shape plus `reportState`, `labId`, `numeric` per marker and an additive `review: { status: "unreviewed" }`; nothing is marked reviewed.

**LAB-04, authenticated ingress.** `POST /integrations/:labId/webhooks/results` and `/status`. The caller presents exactly one `x-lab-webhook-secret` header, compared in constant time against a server-side secret of 32 to 512 characters; a configured sending-address allowlist (`ALDERLEY_CALLBACK_IPS`) is a second check. Missing, placeholder or short secret leaves the laboratory unavailable (503), never open. A user credential on a service route is refused. Verification happens before the body is read. The integration also needs an enabled fence row `integration:alderley`; a disabled fence denies with 403 even with the right secret, which is the operator's off switch. Deliveries run as a service actor (`src/auth/serviceAuthority.mjs`, `src/auth/labPolicy.mjs`) whose writes are confined to records naming its own laboratory. The acknowledgement names decisions and identifiers only, never results or patient details.

**LAB-05, durable revision-aware results.** `src/lab/ingest.mjs` replaces the JSON file store for inbound results. Identity of a delivery is (`sampleID`, result time), per Alderley's answer 6; a synthetic source may give an explicit revision instead, and mixing the two for one sample is quarantined. Each delivery is deduplicated through the repository inbox; an identical retry replays the stored receipt and writes nothing; same identity with different content is a 409 `EVENT_CONFLICT` and is recorded in `inbox_collisions`. Unknown or ambiguous accession goes to the new `lab_quarantine` table (migration 0005) with its raw payload; it never attaches by name or date of birth. A later result time supersedes as a `corrected` full set; the earlier observations stay in `marker_results`, the sample's `deliveries[]` records what superseded what; an earlier result time after a later one is `ignored` as a stale revision. Partial deliveries merge by analyte and never delete; Alderley has said it does not send them, and the code does not assume it. Status callbacks can move a sample until it is complete, then change nothing.

**Adapter fixes.** `src/lab/adapters/alderley.mjs` now sends `x-api-key` (vendor answer 1) and no longer treats a placeholder webhook secret as acceptable.

## What this does not do

- No order is sent (LAB-06). No reconcile route (classified unavailable). Quarantine has no operator resolution route yet; rows carry `status: open`.
- The phone still reads panels from its mock or the prototype; the client is not switched to these routes in this candidate.
- `blood.read` is a capability grant, so an athlete sees nothing until an operator grants it, like `profile.read`.
- Coach, reviewer and export access to results: not granted anywhere; CORE-07 and COACH tickets.
- Operation 2's pinned source on `claude/integration` is not this branch; merging requires re-pinning and a QA re-check of that package.

## Independent QA and dispositions

`docs/release/CORE06_LAB_QA_REVIEW_20261102.md`: ACCEPT WITH CONDITIONS at local scope, no blocking finding, no authorization bypass, cross-athlete read, credential shortcut or route to a prototype handler found. Seven SHOULD FIX findings, dispositions:

| # | Finding | Disposition |
| --- | --- | --- |
| F1 | A multi-sample body failed as a whole after earlier samples had committed; the vendor's retry could never reach 200. | Fixed: each sample is answered on its own (`applied`, `duplicate`, `quarantined`, `ignored` or `rejected` with its code); a retry replays committed receipts. Failures the vendor should retry (storage, conflict, switched-off fence) still fail the whole request. A single-sample body keeps the plain error status. |
| F2 | An unrepresentable analyte (unmapped code with a name over 80 characters) or an empty marker set rolled the whole delivery back, so nothing was retained and the delivery was permanently unprocessable. | Fixed: retained as a quarantine row with its raw payload, reason `invalid_markers`; the sample is untouched. |
| F3 | Alderley codes `AB12` and `B12` both map to the catalogue key `b12`, while the contract keeps active and total B12 distinct. | Open, TL decision needed with the LAB-02 owner: the catalogue mapping is accepted LAB-02 work and is not changed here. Mitigation in this candidate: every observation retains the laboratory's own analyte code (`sourceAnalyteCode`) and observation identifiers include the delivery index, so no data is merged or lost in storage and the identities can be split without re-ingesting. |
| F4 | Refused requests shared the 12 per minute sign-in bucket, so anonymous probing could lock sign-in out for a minute. | Fixed: refused requests have their own bucket (60 per minute); sign-in traffic is unaffected by probing. |
| F5 | Blood routes identify the athlete by the session subject identifier, not the verified `identity_principals.client_id`. | TL decision: the subject identifier is the athlete identifier for records, consistent with the accepted profile slice. LAB-06 must carry the same identifier on orders; recorded as a LAB-06 condition. |
| F6 | The sending-address allowlist is judged on the TCP peer address only; behind a proxy every delivery would be denied. | Operator instruction amended below: set `ALDERLEY_CALLBACK_IPS` only where the Node process sees Alderley's connection directly; otherwise leave it unset and rely on the shared secret. Forwarded-for headers are deliberately not trusted. |
| F7 | Nonnumeric and bounded results were served as `value: 0` with `numeric: false`. | Fixed: `value: null`, with the text and comparator in `rawResult`. The client type must accept null before it reads these routes. |

Notes the reviewer raised that remain open for later tickets: row-level security on the lab tables is environment-scoped and isolation rests on application policy (as for every legacy table); status callbacks apply in arrival order; every blood read writes a receipt and audit row; the prototype `npm start` entry still launches the prototype server and no runtime entry point calls `createApplicationServer` yet (that wiring is the managed application-session work); `lookupMarkerKey` reads the prototype JSON store during parsing, read only.

## Evidence

Disposable PostgreSQL 17.6 (`@embedded-postgres/darwin-arm64@17.6.0-beta.15`, `pg@8.23.0`), Node 24.13.0, private Unix sockets only, zero network attempts recorded by the test guard.

- New: `test/core/sessions/route-table.test.mjs` (2 tests), `test/core/lab/ingress.test.mjs` (5 tests), QA's `test/core/lab/qa-probes/lab-ingress-probes.test.mjs` (11 tests, updated to assert the fixed behaviour for F1, F2, F4 and F7).
- Full run after the fixes: `test/core/sessions/*.test.mjs`, `test/core/persistence/*.test.mjs`, `test/core/*.test.mjs`, `test/core/request-validation/*.test.mjs`, `test/lab/*.test.mjs` plus the new files: 312 tests, 312 pass, 0 fail (with the client register hook for the two suites that import client TypeScript).
- Expectation changes to existing tests: schema version 4 to 5 and collection count 9 to 10 (migration 0005); the dispatch test's classified prototype routes 404 to 503; the sign-in rate test needs a 13th call because refused requests no longer draw from the sign-in bucket. Nothing else was weakened.
- Operator-package suites (`application-install`, `application-managed`, `application-recovery`, `profile-operation1`, `profile-operation2`): the same seven failures as an untouched checkout of `claude/integration` under identical tooling (this copy lacks the original checkouts and commits, recorded 31 October), plus one expected failure, Operation 2's source-pin check, because this branch changes pinned source by design.

## Operator needs before any staging use

1. Migration 0005 applied inside a reviewed managed operation, not as setup, followed by the runtime grants (`grantRuntime`).
2. A fence row `('<environment>', 'integration:alderley')`, enabled only when the receiver is meant to accept.
3. `ALDERLEY_WEBHOOK_SECRET` (32 to 512 characters) in the server's private environment; tell Alderley the header name `x-lab-webhook-secret` and share the secret privately. Set `ALDERLEY_CALLBACK_IPS=62.64.230.90` only if the Node process receives Alderley's TCP connection directly (no proxy or load balancer in front); otherwise leave it unset.
4. `blood.read` granted to the pilot athlete.
5. Operation 2's package must be re-pinned and re-checked by QA before this branch is merged to `claude/integration`.
