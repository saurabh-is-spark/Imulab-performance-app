# Independent QA review: CORE-06, LAB-04 and LAB-05 candidate

2 November 2026. Reviewer: independent QA (did not write the code). Candidate: uncommitted working tree on branch `claude/core06-lab` over `98fc662` (14 new files, 10 modified, migration 0005). Nothing was committed or pushed, no migration, install, recovery or operator script was run as setup, no network, staging, vendor endpoint or credential was used. Local disposable PostgreSQL 17.6 only, under the suite's network guard (Unix sockets only). Source files were not changed; my probes live in `imulab-backend/test/core/lab/qa-probes/`.

## Verdict

**ACCEPT WITH CONDITIONS at local scope.**

No authorization bypass, cross-athlete read, credential shortcut or route to a prototype handler was found. The route table, the service actor, the ingress credential and the inbox deduplication hold under the probes below. The conditions are about what happens to legitimate laboratory traffic and what the athlete is shown, not about who can get in: F1 to F3 must be fixed before any vendor delivery is pointed at this receiver, F4 to F7 need a TL decision or fix before the phone reads these routes. Nothing here is proof of the phone journey or of managed behaviour.

| Area | Verdict | One line |
| --- | --- | --- |
| A. Route table and dispatch | ACCEPT WITH CONDITIONS | Deny-by-default holds. Refusals drain the sign-in bucket (F4). |
| B. Service authority and lab policy | ACCEPT | Confined as claimed for every write the code performs; policy is broader than the code uses (N1, N2). |
| C. Ingress credential | ACCEPT WITH CONDITIONS | Constant-time, single header, body read after verification. Allowlist is a deployment trap (F6). |
| D. Idempotency and ordering | ACCEPT WITH CONDITIONS | Replay, collision, correction and stale paths are right for one sample per message. Multi-sample bodies and unmapped analytes are not (F1, F2). |
| E. Blood read-back | ACCEPT WITH CONDITIONS | Isolation holds. Analyte identity (F3), value 0 (F7) and the route identifier (F5) drift from the frozen contract. |
| F. Migration 0005 | ACCEPT | Same pattern as 0002; grant step must be rerun (N9). |
| G. Adapter and prototype | ACCEPT WITH NOTE | `x-api-key` and placeholder refusal are correct; `npm start` still launches the prototype (N10). |
| H. Evidence honesty | ACCEPT WITH NOTE | The two suites prove what they say; several document claims are untested (listed under H). |

## What I ran

From `imulab-backend`, Node 24, `--test-concurrency=1`, `TMPDIR=/private/tmp` and the two `CORE04_*` variables as in the brief:

| Command | Result |
| --- | --- |
| `node --test test/core/lab/ingress.test.mjs test/core/sessions/route-table.test.mjs` | 7 of 7 pass (2.3 s) |
| `node --test test/core/lab/qa-probes/lab-ingress-probes.test.mjs` (mine) | 11 of 11 pass |
| the four modified existing suites, one at a time | all pass, see table below |
| `node --input-type=module -e` route matcher probes (no database) | 15 shapes, recorded under A |

Modified existing suites (expectation edits are only migration count 4 to 5, collection count 9 to 10, and the dispatch test's classified routes moving from 404 to 503; nothing weakened):

| Suite | Result |
| --- | --- |
| application-http 18 | all pass, first run |
| repository 22 | all pass |
| athlete-profiles 3 | all pass |
| sessionStore 22 | all pass |
| lab/ingress 5 (rerun alone; the 7 above includes route-table's 2) | all pass |

My probes assert the observed behaviour, including the defects, so a fix will make the corresponding assertion fail and the probe should then be updated. The probes that document defects are named in each finding.

## Findings

Severity: BLOCKING stops acceptance; SHOULD FIX before the step named in the finding; NOTE is information for TL.

### F1. SHOULD FIX. A multi-sample delivery is acknowledged as a whole although its batches commit one by one

`src/auth/labIngress.mjs:44-52`, `src/handlers/labIngressHandlers.mjs:43-45`. `run` opens one service transaction per batch and returns a single response after the loop. If batch 2 fails (bad accession, long analyte name, collision, storage error), batch 1 has already committed and the vendor receives 400 or 409 for the whole message with no `decisions` array. The vendor's retry replays batch 1 and fails on batch 2 again; the message can never be acknowledged with 200. Probe "D: a multi-sample delivery is acknowledged as a whole" (two-sample body: 400, `samples` = 1, second attempt 400 again).

Alderley has not said whether a callback carries one sample or several (vendor follow-up 2), and `parseResults` accepts arrays, `results[]` and `records[]`. Fix: either reject bodies with more than one sample until the vendor confirms the shape, or run the loop to completion, record a per-batch decision for failures, and return 200 with mixed decisions (the inbox already makes each batch idempotent). The 400 for the `>50` case and the `VALIDATION_FAILED` for an empty parse are fine because nothing has been written.

### F2. SHOULD FIX. One unmapped analyte with a long name makes a valid delivery permanently unprocessable, and nothing is retained

`src/lab/adapters/alderley.mjs:148-159`, `src/lab/ingest.mjs:38-40`. An unknown `biomarkerId` falls back to a key slugged from `biomarkerName`; a name over 80 characters fails `analyteKey` and `observationRecord` throws `INVALID_INPUT`. That throw happens after `acceptEvent` and the raw payload insert, so the transaction rolls back: no inbox row, no raw payload, no quarantine row, 400 to the vendor, identical result on every retry. Probe "D: one unmapped analyte with a long name" (`inbox` 0, `raw_payloads` 0, repeat 400). The frozen contract requires raw vendor input to be persisted in restricted storage with traceability, and the vendor answers require every delivery to be retained with its result time. Alderley panels are configurable, so a new line item is a realistic event.

Fix: quarantine (reason `unmappable_analyte`) with the raw payload instead of throwing, or truncate the slug and keep `sourceAnalyteCode` for traceability. The empty-marker case (`ingest.mjs:95`) has the same shape but is defensible because Alderley sends complete sets only.

### F3. SHOULD FIX. Active B12 and total B12 share one analyte identity; duplicate codes in one delivery are all current

`src/lab/adapters/alderley.mjs:22-23` map `AB12` and `B12` both to `b12`. CONTRACTS.md section 4: "Active B12 and total B12 must have distinct analyte identities." This is inherited from the prototype adapter, but the candidate is the first to write it into durable `marker_results` and serve it to the athlete. Probe "D/E: the athlete-facing panel shows duplicate keys" shows two markers with `key: "b12"` in one panel and two `ferritin` markers when the same lab code appears twice. A partial merge (`ingest.mjs:102-104`) keys by analyte and would silently keep only the last of such duplicates. Fix: map `AB12` to `active_b12` (and check `FOL`/`FOLATE`), and either reject or quarantine a delivery whose markers repeat an analyte key.

### F4. SHOULD FIX. Twelve anonymous requests to unknown paths lock out sign-in for about a minute

`src/routes/table.mjs:108-111`, `src/http.mjs:10-15`. `admissionGroup` puts every unknown path, wrong method and unavailable route into the `auth` bucket (12 per minute, 2 active), the same bucket as `/auth/session` and `/auth/logout`. The author notes this follows the baseline server, but the classified table makes the attack surface explicit: `GET /nope-0` to `/nope-11` from anywhere, no credential, and the next legitimate session activation is 429. Probe "A: twelve anonymous probes of unknown paths exhaust the sign-in bucket" (12 x 404 then POST `/auth/session` with a valid token is 429 `RATE_LIMITED`). Service routes are in `standard`, so a verified delivery still works. Fix: give refusals their own bucket (or the standard bucket with a per-peer limit) so that probing cannot starve authentication.

### F5. SHOULD FIX (TL decision). The blood route identifies the athlete by subject id, not by the verified client mapping

`src/auth/applicationBlood.mjs:16`, `src/auth/bloodPolicy.mjs:15,18`. `owned()` requires `clientId === actor.subjectId` and the finds are scoped by `client_id = subjectId`. The principal row carries a verified `client_id` (`identity_principals.client_id`, `client-a` for principal-a in the fixture) which the policy ignores. CONTRACTS.md section 1 says the actor carries `clientId` "where a verified mapping exists" and `clientId` is "never a provider account identifier". Probe "D/E" asserts `GET /clients/client-a/panels` is 404 for principal-a. Today orders are seeded with `clientId = principal id`, so the test passes; LAB-06 has to decide which identifier an order carries before any real order exists, and if it is the mapped client id the blood routes return nothing. Safe direction (nothing leaks), but it is a decision that must be made once, not inferred from this candidate.

### F6. SHOULD FIX (operator instruction). The address allowlist is judged on the socket peer address, so it denies everything behind a proxy

`src/auth/labIngress.mjs:10-13,22`. `remoteAddress` is `req.socket.remoteAddress` with the `::ffff:` prefix stripped; forwarding headers are ignored (correctly, since no trusted proxy is configured). The candidate's operator step 3 says to set `ALDERLEY_CALLBACK_IPS=62.64.230.90`. On any host that terminates TLS or load-balances in front of Node, the peer is the proxy and every Alderley delivery is 401. Probe "C: the sending-address allowlist" (`62.64.230.90` and `::ffff:62.64.230.90` pass; `10.0.0.7` with `x-forwarded-for` fails; a Unix socket peer fails). Fix: state in the operator steps that the allowlist is only valid when Node sees the vendor's TCP connection directly; otherwise leave it empty and rely on the secret, or add an explicit trusted-proxy configuration later.

### F7. SHOULD FIX (TL decision before the client reads these routes). Nonnumeric and bounded results are served as `value: 0`

`src/lab/project.mjs:16`. `<0.3` and `HAEM` both become `value: 0, numeric: false`, with the comparator only visible in `rawResult`. CONTRACTS.md: "Unknown measurements are `null` with a reason, not zero" and markers carry `valueNumeric | null` and `comparator`. The author's note that the client "never plots 0" is a promise about a client that has not been changed. Probe "D/E" asserts the current shape. Fix: `value: null` (or `valueNumeric: null` plus `comparator`) with the client coordinated, since the existing Panel type says `number`. Also `collectedAt` is stored as the vendor string and shown as a ten-character date without precision metadata, and `price` comes from the order's mock price.

### Notes

| ID | Where | Observation |
| --- | --- | --- |
| N1 | `src/auth/labPolicy.mjs:10-11` | `ownRecord` is `id.includes(":alderley:")`, a substring test. Unreachable today because the accession grammar excludes `:` and every id is built by `ingest.mjs`, but a record such as `sample:otherlab:x:alderley:y` passes (probe "policy objects in isolation"). Prefer `id.startsWith(\`${collectionPrefix}:${labId}:\`)`. |
| N2 | `src/auth/labPolicy.mjs:24-29` | `read` of `samples`, `orders`, `patients` by any id and `find` on `patients` by any id are allowed; the code never reads patients and only reads its own sample. Tighten to what `ingest.mjs` uses. Marker inserts are checked by id, not by `data.sampleId`. |
| N3 | `0002_legacy_records.sql:26`, `0005:23` | Row-level security on `samples`, `marker_results`, `orders`, `users`, `patients` and `lab_quarantine` is environment-only. With principal `principal-b` the runtime role sees athlete A's sample and markers; with principal `integration:alderley` it sees `users` (probe "E/F"). Isolation rests on the application policy, as it did before this candidate. `athlete_profiles` is correctly hidden from the service principal. A per-row policy for `samples`/`marker_results` (`client_id = principal OR actor_kind = 'service'`) would be cheap defence in depth; quarantine has no owner so environment-only is right there. |
| N4 | `src/handlers/labIngressHandlers.mjs:35-37` | Anonymous callers learn the integration state: 401 means configured, 503 known but unconfigured, 404 no adapter (probe "C: what an anonymous caller learns"). Deliberate and consistent with the capability-state rule; recorded so nobody mistakes it for a leak of the secret. No timing or message oracle for the secret value was found: SHA-256 then `timingSafeEqual`, one header exactly, length cap 1024. |
| N5 | `src/lab/ingest.mjs:130-160` | Status callbacks apply in arrival order; `labreceivetime` is only part of the event id. "Pending" then a late "Ordered" regresses the sample to `ordered` (probe "D: status callbacks"). After `complete` nothing changes, as claimed. Acceptable under "never guessed from receipt time", but a delayed earlier notice does move the status. |
| N6 | `src/lab/ingest.mjs:19-30,58` | `2026-02-02T10:00:00+01:00` after `2026-02-02T09:00:00Z` with the same markers is a 409 `EVENT_CONFLICT` and an `inbox_collisions` row, because identity matches and the raw payload differs (probe "D: the same accession at another laboratory"). Correct under the rules; worth telling the vendor that result time must be stable in text as well as instant. Each collision costs one `inbox_collisions`, one `operations` and one `audit` row; the follow-up is keyed by the receipt digest so identical collisions replay. Bounded only by admission. |
| N7 | `src/lab/ingest.mjs:32-36,102-108,116` | The partial path is unreachable through the Alderley adapter (it never sets `reportState`), and the `sourceRevision` path is unreachable because only the Alderley adapter is registered (`registry.mjs:17`). If a partial ever arrives after a final, the sample's `reportState` becomes `partial` and its status drops from `complete` to `received`, and the next full delivery is labelled `final` not `corrected`. Not a defect for Alderley today; the claim about synthetic revisions is untested. |
| N8 | `src/auth/applicationBlood.mjs:15,19-27` | Every list or read inserts one immutable `operations` row (`{found,count}` or `{found}`) and one `audit` row (probe "D/E": 5 reads add 5 rows). Receipts never hold results; I searched `operations.result` for marker names and units and found none. Each `tx.find` re-runs the full authorisation, including a provider check, so a list of N panels makes N+3 provider calls; more than 200 samples or 200 markers is `RESULT_TOO_LARGE`, which the session authority maps to 503 for ever. |
| N9 | `src/persistence/migrate.mjs:98-100` | `lab_quarantine` gets `SELECT, INSERT, UPDATE` for the runtime role, consistent with the legacy record tables and future resolution; no `DELETE`, `TRUNCATE` or `TRIGGER` (probe "E/F"). As with F-13 of the profile review, `grantRuntime` must be rerun after migrating an already granted database, and the candidate's operator step 1 does not say so. 0005 matches the 0002 pattern exactly (environment policy, revision and delete triggers, revokes); it is not the 0004 per-principal pattern, which is right for an ownerless table. |
| N10 | `package.json` `start`, `src/server.mjs:24-26`, `src/lab/adapters/alderley.mjs:241-250` | `npm start` and `npm run dev` launch the prototype `server.mjs` with `router.mjs` and `initLabStore()`. No runtime entry point calls `createApplicationServer`; only the fixtures and the managed worker do. The prototype `verifyWebhook` still accepts `Authorization: Bearer <secret>` and compares with `===`; it does refuse a placeholder. The deny-by-default claim therefore holds for the reviewed server only, and an operator who runs `npm start` gets the prototype. |
| N11 | `src/lab/adapters/alderley.mjs:4,149`, `src/lab/db.mjs:51-54` | `resolveMarkerKeyFromLabCode` calls `lookupMarkerKey`, which reads the JSON file store (`data/lab-store.json` or `IMULAB_LAB_DB_PATH`) into a process-wide cache on the first results delivery. Read-only and empty when the file is absent, but the claim that the JSON store is unreachable through the reviewed server is not strictly true. |
| N12 | `src/http.mjs:9` | `X-Lab-Webhook-Secret` is in the CORS `Access-Control-Allow-Headers` list. A laboratory does not call from a browser; the header need not be advertised. |
| N13 | `src/routes/table.mjs:100` | A 405 on a path that mixes protected and unavailable routes advertises the unavailable method (`PUT /clients/a/panels` gives `Allow: GET, POST` while `POST` is 503). Cosmetic. `/integrations/<anything>/webhooks/results` is admitted in the `standard` bucket and refused inside the handler with 404; `/integrations/garmin/webhooks/results` matches `:labId` (there is no garmin results route) and is 404 for the same reason. Percent-encoding, trailing slash, double slash, uppercase, dot segments, absolute-form URLs, 600-character paths, HEAD and extra segments are all `found: false` or 405; `OPTIONS` is answered 204 before matching, as before. |
| N14 | `src/handlers/labIngressHandlers.mjs:42`, `src/http.mjs:224` | A declared body over 256 KiB gets 413 and the connection closed; a client still writing sees EPIPE rather than the reply (probe "C"). Inherited behaviour, same as profile F-05. |
| N15 | `src/lab/ingest.mjs:81-82` | An `ambiguous_ordering` quarantine row carries `clientId`. The document says quarantine never attaches to an athlete; here the order is already known, so it is a label, not an attachment. `ambiguous_accession` is unreachable because `orders` has `UNIQUE (environment, lab_id, accession_id)`. |
| N16 | `docs/technical-lead/sprint/CORE06_LAB_INGRESS_CANDIDATE_20261102.md` | The "Evidence" section is still headed "to be completed when the suites finish". The two suites exist and pass; the section should be filled in before TL acceptance. |

## Answers to the review questions

**A. Route table.** No request reaches a handler unclassified: `routes` in `application.mjs:45-61` returns before any handler for `found: false`, unavailable-only, wrong method or an `unavailable` entry, and the final fallthrough is 404. The prototype `router.mjs` is not imported by `application.mjs`; the only path to it is `server.mjs` (N10). Literal-over-parameter precedence has no hole for the listed routes: `garmin` literals win where a garmin route exists at that shape, and where none exists the request is a lab route whose handler returns 404 (N13). The 503 reply names only the capability state (N4). The admission classification is a denial-of-service on sign-in (F4).

**B. Service authority.** `createServiceAuthority` admits only `kind: "service"` actors with validated identifiers and a registered operation; the actor has no subject, session or capabilities, so `createOwnBloodPolicies`, `createOwnProfilePolicies` and `ownSessionPolicy` return false for it (probe "policy objects in isolation"), and the lab policy returns false for a human actor. The human runtime cannot reach `lab.ingest.*` because those operations are not in its policy map (`sessionRuntime.mjs:61`). Writes are confined to `samples`, `markerResults`, `rawPayloads`, `labQuarantine` whose id contains `:alderley:`; `patients`, `orders`, `users`, `athlete_profiles`, `consents` are never writable. The fence `integration:alderley` is locked `FOR UPDATE` and must be enabled (author's test shows 403 when disabled). RLS does not add isolation for the service principal (N3). The collision follow-up is bounded per identical collision and unbounded across distinct bodies within admission limits (N6).

**C. Ingress credential.** Constant-time digest compare, exactly one header, body read after verification, 256 KiB and 10 s body limits, `application/json` only, `Authorization` and `Cookie` refused. No way to 200 without the secret was found: missing, wrong, off-by-one, duplicated and user-credential cases are 401 and reach no SQL (author's test, confirmed). Oracle: N4. Proxy and IPv4-mapped handling: F6.

**D. Idempotency and ordering.** Identical retry: `duplicate`, nothing written (author's test). Same identity, different content: 409 and one `inbox_collisions` row. Later result time: `corrected`, previous observations retained, `deliveries[0].supersededBy` set. Earlier result time: `ignored`/`stale_revision`, raw payload retained. Partial: never deletes, unreachable for Alderley (N7). Status before results: creates the sample with the order's client; status after complete: no write (probe). Same accession at another lab: `unknown_accession` quarantine, nothing attached (probe). Bad accession characters: 400 before any transaction, but see F1 for mixed bodies. Duplicate analyte keys: unique observation ids, all current (F3). More than 50 batches: 400, nothing written. Empty markers: 400, rolled back, no inbox row. `receivedAt` (ours) is never used for ordering; only for display fallback when `collectedAt` and `processedAt` are absent. Contract drift in the sample record: `reportState` values match; `review` is always `unreviewed`; `collected` lacks precision metadata (F7).

**E. Blood read-back.** Athlete B cannot read A's panel by list, by id under A's path, by id under B's own path, or by query (author's test; a query string is 400). The `owner_client_id` join (`repository.mjs:166-168`) joins `marker_results.sample_id` to `samples.id` and filters `samples.client_id`, both generated columns from the record JSON, so a marker is reachable only through a sample whose `clientId` equals the subject. `panelFromRecords` filters to `currentObservationIds`, so superseded observations are not shown (author's test after correction). `value: 0`: F7. Receipts and audit rows: no panel content (N8).

**F. Migration 0005.** Equal to the 0002 pattern; see N9 for the grant rerun. Check constraints require `labId`, `externalSampleId`, `reason` strings and `status` in `open|resolved|rejected`.

**G. Adapter.** `postOrder` and `getByBarcode` send `x-api-key` and skip on a placeholder key; `verifyWebhook` refuses a placeholder. Neither is executed by any test (network). Prototype still accepts Bearer (N10).

**H. Evidence honesty.** The two new suites run the real route table, service authority, policies, parser, repository and PostgreSQL, and their assertions match their names. Claims in the candidate document that no test exercises: the address allowlist in the accepting direction (only the denying direction is tested; my probe covers the verifier directly); IPv4-mapped peers; "a synthetic source may give an explicit revision" and "mixing the two for one sample is quarantined" (no synthetic adapter is registered); partial merge; status before results; the 50-batch limit; the body size limit; `x-api-key` and the adapter placeholder refusal; the bounded collision follow-up beyond one collision; the `blood.read` grant path (granted by SQL in tests, as for `profile.read`); anything about the phone.

## What I tried and could not break

Service route with: no header, wrong secret, secret with one byte added or removed, two secret headers, secret plus a session token, secret plus a cookie, secret in uppercase header name (Node lowercases), secret on `GET` (405), mixed-case lab id (404), unknown lab id (404), `text/plain`, invalid JSON, oversized declared body, chunked body without content-length (accepted for a verified caller), query string (ignored). Disabled fence (403). Cross-lab accession. Same instant written two ways. Missing result time. 51 batches.

Blood routes: another athlete's path, another athlete's panel id under own path, own path with another's panel id, unknown panel id, query string, no token, revoked `blood.read`, restart and re-read, the mapped client id in the path (404, F5).

Route table: 15 malformed or boundary shapes (N13); all refused before SQL.

## Not verified

- Managed Supabase behaviour, the managed role, backups and `FORCE ROW LEVEL SECURITY` for a non-superuser owner of `lab_quarantine`.
- Any real Alderley message: the example JSONs have not arrived; the test bodies are shaped from the published field names. Whether a callback carries one or many samples, whether a retry is byte-identical, and whether the result time is UTC.
- The adapter's outbound calls (`postOrder`, `getByBarcode`) and the prototype webhook handler, by execution.
- Behaviour behind a real reverse proxy (F6 is argued from `req.socket.remoteAddress` and a direct verifier probe).
- Any phone, client rendering of `numeric: false`, or the `blood.read` grant workflow.
- Load: the N+3 provider calls per list (N8) were not measured.

## How to rerun the probes

From `imulab-backend`, with `TMPDIR=/private/tmp` and the two `CORE04_*` variables set as in the brief:

`node --test --test-concurrency=1 test/core/lab/qa-probes/lab-ingress-probes.test.mjs`

The probes assert current behaviour, defects included. When F1, F2, F3, F4 or F7 is fixed, the named assertion will fail and should be inverted to become the regression test.

## TL disposition, 2 November 2026

Fixed and re-verified in the same candidate: F1 (per-sample acknowledgement; retry replays committed receipts; retryable failures still fail the whole body), F2 (unrepresentable analytes and empty marker sets are retained and quarantined with reason `invalid_markers`), F4 (refused requests have their own admission bucket, 60 per minute, separate from sign-in), F7 (nonnumeric results are `value: null`). The probe file was updated to assert the fixed behaviour and kept as a regression suite. Decided and recorded without code change: F5 (the subject identifier is the athlete identifier for records; LAB-06 must carry the same identifier), F6 (operator instruction amended: the address allowlist is set only where Node sees the vendor's connection directly). Open for the LAB-02 owner: F3 (one catalogue key for active and total B12); mitigated by retaining each observation's laboratory analyte code. Full rerun after the fixes: 312 tests, 312 pass. Details in `docs/technical-lead/sprint/CORE06_LAB_INGRESS_CANDIDATE_20261102.md`.
