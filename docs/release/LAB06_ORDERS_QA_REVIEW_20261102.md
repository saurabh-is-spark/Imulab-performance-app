# Independent QA review: LAB-06 lab order submission candidate

2 November 2026. Reviewer: independent QA (did not write the code). Candidate: uncommitted working tree on branch `claude/core06-lab` over `e19074b` (7 new files, 3 modified source files, plus a one-line expectation edit in `test/core/sessions/route-table.test.mjs` that is not in the declared file list, see N9). Nothing was committed or pushed, no migration, install, recovery or operator script was run as setup, no network, staging, vendor endpoint or credential was used. Local disposable PostgreSQL 17.6 only, under the suite's network guard (Unix sockets only), vendor replaced by a scripted `fetchImpl`. Source files were not changed; my probes live in `imulab-backend/test/core/lab/qa-probes/lab-orders-probes.test.mjs`.

## Verdict

**ACCEPT WITH CONDITIONS at local scope.**

The core mechanism is sound: the order record and a server-minted sample identifier are committed before any vendor call, an identical retry replays without a second call, a different body under the same key is 409, the send runs as the integration's service principal behind the `integration:alderley` fence, a live lease is respected and a stale attempt cannot record. No cross-athlete read or write, credential leak or route bypass was found, and concurrent probes produced one order and one vendor call every time. The conditions concern truthfulness at the edges, which is the point of this ticket: an order can be shown as "rejected by the laboratory" when the laboratory was never called or when our own key or address is wrong (F1, F4); refusals are frozen into the idempotency receipt (F2); a first-attempt 409 is treated as confirmation (F5); there is no backoff or background recovery (F6); the full patient payload lands in the immutable `operations` table (F7); and the default `sampleTaken` is the order time, not a collection time (F8). F7 must be fixed before any real person's data passes through this path; the others before the phone checkpoint uses ordering. Nothing here is evidence of the phone journey, a managed database or the live vendor.

| Claim in the brief | Verdict | One line |
| --- | --- | --- |
| 1. Reserve before send, once per attempt, replay, 409 on changed body | HOLDS | Author's test plus P1 (six concurrent first placements, one order, one call). Refusals are also replayed (F2). |
| 2. Service principal, fence, confinement | HOLDS | Policy probe: no update by the athlete, no other lab, no other collection. Place policy is broader than the code (N3). |
| 3. Classification of vendor answers | HOLDS WITH CONDITIONS | 4xx is never ordered and transport failures never fail, but 401/403/404 are "laboratory rejected" (F4) and a first-attempt 409 is "ordered" (F5). |
| 4. Lease | HOLDS | Live lease respected, expired lease resent, record step guarded by attempt number. No backoff (F6). |
| 5. Nothing fabricated | HOLDS WITH CONDITIONS | Name, sex and DOB come from records; but `sampleTaken` defaults to now (F8), and invalid but present data is stored and shown as a lab rejection (F1). Intersex and prefer_not_to_say messaging (F3). |
| 6. No credential, patient detail or vendor body in responses, logs, SQL | PARTLY | Key: only in `x-api-key`, never in SQL. Patient payload is in the immutable dispatch receipt (F7) and in the SQL trace by design (N1). The vendor message reaches the athlete as `detail` (N2). No logging in the new files. |
| 7. Cross-athlete | HOLDS | Author's test (principal-b: list 404, place 404, own list empty); route client id must equal subject. |
| 8. Concurrency | HOLDS | P1, P2, P3. Retryable 503s under contention (N4). |
| 9. Route table and refusals | HOLDS | P11: 405 with `Allow: GET, POST`, query 400, `POST /panels` 503. |
| 10. Regression of CORE-04/05/06, LAB-04/05 | NONE FOUND | Ingress, ingress probes, route table and application-http suites pass; frozen files untouched. |

## What I ran

From `imulab-backend`, Node 24, `--test-concurrency=1`, `TMPDIR=/private/tmp` and the two `CORE04_*` variables as in the brief. No test failed on timeout; no rerun was needed.

| Command | Result |
| --- | --- |
| `node --test test/core/lab/orders.test.mjs` | 6 of 6 pass (4.2 s), run twice |
| `node --test test/core/lab/qa-probes/lab-orders-probes.test.mjs` (mine) | 14 of 14 pass (2.0 s) |
| `node --test test/core/lab/ingress.test.mjs` | 5 of 5 pass |
| `node --test test/core/lab/qa-probes/lab-ingress-probes.test.mjs` (previous review) | 11 of 11 pass |
| `node --test test/core/sessions/route-table.test.mjs` | 2 of 2 pass |
| `node --test test/core/sessions/application-http.test.mjs` | 18 of 18 pass |

My probes assert observed behaviour, including the defects, so a fix flips the named assertion and the probe should then be updated.

## Findings

Severity: BLOCKING stops acceptance; SHOULD FIX before the step named in the finding; NOTE is information for TL.

### F1. SHOULD FIX. Present but invalid patient data is stored and shown as "The laboratory rejected this order" with no vendor call

`src/auth/applicationOrders.mjs:32-42` checks only that a name, a sex and a date string exist. The payload grammar (`src/lab/orderTransport.mjs:50-55`: names `^[\p{L}][\p{L}' -]{0,79}$`, DOB `YYYY-MM-DD`) runs later, inside the dispatch lease (`applicationOrders.mjs:76-82`), which writes `state: "failed"` with `outcome: "rejected"`. The athlete receives 201 with `message: "The laboratory rejected this order."` although nothing was sent. Probe P7: display name `Synthetic St. Clair` gives 201, `state: failed`, vendor calls 0, one order stored. Any full stop, digit or name over 80 characters does the same. This contradicts "missing data is a 409 and nothing is stored or sent" for data that is present but unusable, and it puts a false statement about the laboratory in front of the athlete.

Fix: build the payload with `orderPayload` inside `place` before the insert and refuse with 409 (`PROFILE_INCOMPLETE` or a distinct code naming the field). Keep the dispatch guard, but record it as an internal preparation failure, not a laboratory rejection, with its own message.

### F2. SHOULD FIX (before the phone uses ordering). Refusals are committed as the idempotency receipt and replayed after the cause is gone

`src/auth/applicationOrders.mjs:127-132` returns `{ found: true, refused: "PROFILE_INCOMPLETE", missing }`, `{ refused: "ORDER_IN_PROGRESS" }` or `{ found: false }` from the session transaction, so the repository commits it to `operations` under the client's key (`src/persistence/repository.mjs:82-98`). Probe P4: a refusal, then the profile is completed, then the same key is still 409 `PROFILE_INCOMPLETE`; the receipt is `{"found":true,"refused":"PROFILE_INCOMPLETE","missing":["sex","dateOfBirth"]}`. Probe P5: `ORDER_IN_PROGRESS`, the open order then settles to `ordered`, the same key is still `ORDER_IN_PROGRESS`. A phone that keeps one key per "order" intent across a fix-and-retry will never succeed and will tell the athlete their profile is incomplete when it is not.

The refusal is at least recorded (receipt plus audit row), which answers the brief's "clearly recorded" question for missing fields. Fix options for TL: throw the refusal inside the transaction so nothing commits (requires adding the codes to the `safeCodes` allowlist in `sessionAuthorityPrivate.mjs:9-14`, an accepted CORE-04 file, so TL must approve), or keep the receipt and make the contract explicit that a refusal consumes the key and the client must mint a new one. Either way the client contract must say which.

### F3. SHOULD FIX (product decision). Intersex and prefer_not_to_say are told to "complete" a field they completed

`src/auth/applicationOrders.mjs:38-39` maps only `female` and `male`; `intersex` and `prefer_not_to_say` (valid profile values, `src/validation/profileSave.mjs:15`) produce `missing: ["sex"]` and the message "Complete your name, date of birth and sex before ordering." (`src/handlers/labOrderRoutes.mjs:11`). Probe P6. Refusing rather than guessing M or F is the right default because the laboratory's field takes only M or F, and nothing is stored or sent. But the athlete is told something untrue, and the receipt cannot distinguish "not answered" from "answered, not accepted by this laboratory". Similarly `name` comes from `users.displayName`, which the athlete has no route to change (profile save has no name field), so a `missing: ["name"]` refusal is not something the athlete can act on (P7, second half).

Fix: a distinct code or `reason` per field (`absent` versus `laboratory_requires_m_or_f`) and a message that says the laboratory requires one of two values for reference ranges; TL and product to decide whether such athletes may choose a value for ordering only, and to provide a route or support path for the name.

### F4. SHOULD FIX (before any vendor endpoint is configured). 401, 403, 404 and other configuration errors are permanent "laboratory rejected" failures

`src/lab/orderTransport.mjs:96`: every 4xx except 408, 409 and 429 is `rejected`, so `applicationOrders.mjs:97` marks the order `failed`. Probe P8: vendor 401 gives `state: failed`, "The laboratory rejected this order."; vendor 404 the same. The vendor has documented only 201 and 409 bodies (answers, question 5: "Other error bodies (400, 401, 403, 5xx) not given"). A rotated or wrong `ALDERLEY_API_KEY`, which the answers document recommends replacing because it appeared in chat, or a wrong `ALDERLEY_ORDERS_URL`, would fail every order placed meanwhile, tell every athlete the laboratory rejected them, and require each to reorder. A rejection of a well-formed order is the vendor's verdict; a 401 is ours.

Fix: treat only 400 and 422 as order rejections; classify 401, 403, 404, 405 and 415 as a configuration fault that leaves the order pending (or a distinct `held` state with an operator signal) and never marks it failed.

### F5. SHOULD FIX. A 409 on the first attempt is recorded as "ordered"

`src/lab/orderTransport.mjs:95`, `src/auth/applicationOrders.mjs:97,100`. Probe P9: the first and only send answered 409 gives `state: ordered`, `attempts: 1`, `confirmedBy: vendor_duplicate`. Treating 409 as confirmation is sound only when an earlier attempt for this sample exists, because only then can "already exists" mean "our earlier send arrived". On attempt 1 nothing was sent before, so a 409 can only mean a foreign sample with the same identifier or a vendor fault. The consequence is not cosmetic: inbound results are matched by `(lab_id, accession_id)` (`src/lab/ingest.mjs:63-66`), so another patient's results for that identifier would attach to this athlete.

Likelihood today is very low: the suffix is 12 characters from a 32-letter alphabet with no modulo bias (`orderTransport.mjs:29-34`, 60 bits), the vendor's test database is isolated, and the prototype's `mintExternalSampleId` format has no hyphen so it cannot match `SAMPLE_ID`. If the prefix were shared with another system that mints in the same format (for example two IMULAB environments pointed at one vendor database), uniqueness would still rest on randomness only, which holds, but a non-random or sequential minter in the same prefix would make this real. Fix: accept `duplicate` as confirmation only when `lease.attempt > 1` (an outbound payload record for an earlier attempt exists); on attempt 1 hold the order for reconciliation, neither ordered nor failed. Record one prefix per environment as an operator rule.

### F6. SHOULD FIX (before the phone polls this route). No backoff, no background recovery, and a stuck order blocks the athlete

`src/auth/applicationOrders.mjs:99` clears `leaseUntil` on every outcome, and `:151` treats a pending order with no lease as due, so every list request resends. Probe P10: five consecutive lists against a vendor answering 503 produce five more vendor calls (six in total). The vendor limit is 10,000 requests a month with 429 beyond (answers, question 5); a phone polling the order screen while the laboratory is down spends that budget and keeps the laboratory under load. Recovery runs only inside the athlete's own place or list request (`applicationOrders.mjs:107-109,149-155`); if the athlete does not open the app, a crash-interrupted order stays `pending` or `sending` indefinitely, which satisfies "recoverable" only weakly. An order that can never be sent (fence off, configuration fault, permanent 5xx) also blocks every new order with `ORDER_IN_PROGRESS` and there is no cancel route.

Fix: on a retryable outcome set `leaseUntil` (or `nextAttemptAt`) to an increasing backoff and honour it in `list`; record a cap after which the order needs operator reconciliation; TL to decide whether a scheduled worker under the same service principal is in scope before the checkpoint.

### F7. SHOULD FIX (before any real person's data). The full patient payload is written to the immutable `operations` table

`src/auth/applicationOrders.mjs:87` returns `{ proceed: true, attempt, payload }` from the lease transaction; the repository stores every transaction's return value as the idempotency receipt (`repository.mjs:95-98`), and `operations` is protected by `immutable_operation` (`0001_repository.sql:219`). Probe P12: one `lab.order.dispatch` receipt holds `firstName`, `lastName`, `Gender`, `DOB` and `sampleID`; `lab.order.place` and `lab.order.list` receipts hold none. Dispatch keys are random, so this receipt is never replayed; it is pure retention of special-category data in a table with no deletion path and outside the record model. This contradicts the candidate's claim that patient details are kept only on the order and outbound payload records.

Fix: return `{ proceed: true, attempt }` and carry the payload in a closure variable set inside the work function (it is rebuilt on a serialization retry anyway).

### F8. SHOULD FIX (TL decision). `sampleTaken` defaults to the order time and later becomes the sample's collection time

`src/auth/applicationOrders.mjs:137` sets `sampleTakenAt` to the current time when the client omits it, `orderTransport.mjs:58` sends it as `sampleTaken`, and ingest uses `order.sampleTakenAt` as `collectedAt` when the delivery has none (`src/lab/ingest.mjs:124,164`). The athlete's panel can then show the order date as the collection date, and the laboratory receives an order instant labelled as a collection instant. A client-supplied value is a plan, up to 30 days ahead (`src/validation/orderPlace.mjs:29`), also sent as a fact. This is the one place where the candidate supplies a value it does not know. Fix: ask Alderley whether `sampleTaken` may be omitted or is overwritten at receipt, record on the order whether the value is `planned` or `defaulted`, and never let a defaulted value become `collectedAt`.

### Notes

| ID | Where | Observation |
| --- | --- | --- |
| N1 | `applicationOrders.mjs:135-138`, `0002_legacy_records.sql:39-46` | Patient name, sex and DOB are stored inline on the order, copied into every `record_history` revision (three per order, immutable; probe P12) and into the outbound `raw_payloads` record. The record model already has a `patients` collection and an `orders.patient_id` foreign key; the candidate sets `patientId: null`. Acceptable for synthetic data, since the laboratory needs these fields and `raw_payloads` is the restricted raw store; TL should decide before real data whether orders reference a patient record instead of copying it. The fixture's SQL trace contains the DOB (the author's test asserts this deliberately); it never contains the API key. |
| N2 | `applicationOrders.mjs:27`, `orderTransport.mjs:61-64` | On `failed`, the vendor's `message` is returned to the athlete as `detail`, reduced to printable ASCII and 200 characters. The author's test shows `<script>alert(1)</script>` passing through. Safe only if the client renders it as text; a vendor message could echo patient fields, though only the athlete's own. |
| N3 | `src/auth/orderPolicy.mjs:23` | The place policy admits an insert of any `orders` id starting `order:`, including `order:otherlab:...` (policy probe), and cannot see the record body, so `clientId` and `labId` are guaranteed by the code, not the policy. Tighten to `order:alderley:`. The dispatch policy is correctly narrow: no `find`, no other lab, no `users`, `athleteProfiles`, `samples` or order insert. |
| N4 | `repository.mjs:65-68` | Concurrency observed. P1 (six parallel first placements, one key): one order, one vendor call; answers 201 `ordered` x3, 201 `sending` x2 (truthful in-flight), one 503 `TRANSACTION_CONFLICT` with `retryable: true`. P2 (four keys at once): one order, three `ORDER_IN_PROGRESS`. P3 (five lists on a due order): one vendor call; on the first run one list returned 503. Every Alderley service transaction, dispatch and webhook alike, updates the `integration:alderley` fence row, so dispatch traffic contends with result deliveries; bounded by three retries. |
| N5 | `src/handlers/labOrderRoutes.mjs:46` | If the request budget expires after a successful place, the athlete gets 503 "Authentication is temporarily unavailable." although the order exists; a retry with the same key replays it. Message is misleading. |
| N6 | `repository.mjs:176`, `applicationOrders.mjs:115,131` | Place and list read every order of the athlete; at 201 orders `RESULT_TOO_LARGE` (not in `safeCodes`) becomes a permanent 503 for both. Far off, recorded for completeness. |
| N7 | `orderTransport.mjs:94` | The `sampleID` in a 201 body is parsed and then ignored; a mismatch with the sent identifier is not detected. |
| N8 | `src/lab/ingest.mjs:63-66` | Results attach to an order whatever its submission state, including `failed`. Consistent with "the laboratory has the truth", but a failed order receiving results should probably surface for reconciliation. |
| N9 | `test/core/sessions/route-table.test.mjs:14` | Modified but not in the declared file list. The edit only adds `orders` to the allowed handler names; nothing is weakened. |
| N10 | `applicationOrders.mjs:9,63` | Lease is 30 s against a sender capped at 8 s (`application.mjs` uses `min(8000, requestMs/2)`), so a live attempt cannot be overtaken. Expiry compares the application clock with a stored instant, so multi-instance clock skew shortens or lengthens the lease. |
| N11 | `src/lab/orderCatalog.mjs` | Panel codes are unconfirmed by Alderley and prices are 0, as stated. The first real synthetic order may be a 400, which will correctly show as failed. |

## Answers to the review questions

**1. Reserve, send once, replay.** The order insert commits in the athlete's session transaction (`applicationOrders.mjs:127-141`) before `trySend`; the author's history assertion shows `pending`, `sending`, `ordered`. The payload is recorded in the lease transaction before the call. One call per attempt: the call sits between two transactions and is not inside any retry loop. Identical retry: receipt replay, then `dispatch` finds `ordered` (or `sending` with a live lease) and does not call (author's test, P1). Different body, same key: 409 `IDEMPOTENCY_CONFLICT` from the receipt fingerprint (`clientId`, `panel`, `sampleTakenAt`). The key is per athlete because the receipt key includes the principal. Refusals replay too (F2).

**2. Service principal and fence.** `createServiceAuthority` binds `integration:alderley` as principal and locks the fence row, refusing when disabled (author's test: order kept, `attempts: 0`, nothing sent; sent after the fence is re-enabled and the server restarted). The athlete's policies have no `update` and no `rawPayloads`; the dispatch policy reads and updates only `order:alderley:*` and inserts only `raw:alderley:order:*`. Ingest and dispatch policies share a principal but not a capability (`lab.ingest` versus `lab.order`), and each refuses the other's actor (policy probe). Ingest event ids are `<accession>:<time or revision>` with no `:` allowed in the accession, so they cannot collide with `raw:alderley:order:*`.

**3. Classification.** 201 ordered, 409 ordered, other 4xx failed, everything else pending (author's tests and P8, P9, P10). A 4xx is never ordered. A timeout, network error, 429 or 5xx is never failed. Soundness of 409 as confirmation: F5. Classification of our own faults: F4.

**4. Lease.** Live lease respected and expired lease resent (author's crash scenario). The record step re-reads under the order's row lock and writes only if `state === "sending"` and `attempts` equals its own attempt (`applicationOrders.mjs:95`), so an attempt overtaken after lease expiry cannot overwrite the newer attempt. Backoff: F6.

**5. Nothing fabricated.** Name from `users.displayName` (first word, then the rest), sex and DOB from `athlete_profiles`; missing values are 409 with nothing stored or sent (author's test). Exceptions: `sampleTaken` (F8) and invalid-but-present data (F1). Intersex and prefer_not_to_say: the refusal is acceptable, the message and record are not (F3).

**6. Secrets and patient data.** The key exists only in the config closure and the `x-api-key` header (author's test checks every call's headers and the SQL trace). No `console` or logger call in the new files. Responses carry no patient field, key or idempotency key (author's regex check). Patient data in an immutable receipt: F7. In the record model: N1. Vendor text: N2.

**7. Cross-athlete.** `owned()` requires the route client id to equal the subject; finds are scoped by `client_id = subjectId`; principal-b gets 404 on A's list and place and an empty own list; results for A's order are invisible to B (author's test). The order carries the session subject id as `clientId`, the same identifier the blood routes use, which satisfies the F5 condition of the previous review.

**8. Concurrency.** N4. Same-key first placements resolve through the identity fence lock and the receipt; different keys through SERIALIZABLE on the athlete's order set; concurrent dispatches through the order row lock plus the fence lock, the loser rereads `sending` with a live lease and does not call.

**9. Route table.** P11 and the author's test: unknown methods 405 with `Allow: GET, POST`, a query string 400 on GET and POST, `POST /clients/:id/panels` 503, `/clients/:id/orders/:x` 404, unconfigured ordering 503.

**10. Regression.** The `application.mjs` refactor builds one service authority for ingest and dispatch policies; ingress (5), ingress probes (11), route table (2) and application-http (18) all pass. `sessionAuthorityPrivate.mjs`, `serviceAuthority.mjs`, `repository.mjs`, `labPolicy.mjs`, `ingest.mjs` and the migrations are unchanged.

## TL disposition, 2 November 2026

Verdict accepted at local scope. Dispositions, with the fixes re-verified by the author's suite and by these probes, which now assert the corrected behaviour (P4 to P10, P12 and the policy probe were updated; the rest stand).

| # | Disposition |
| --- | --- |
| F1 | Fixed. `patientFrom` checks name, date of birth and sex the way the payload will; an unsendable value is 409 `PROFILE_INCOMPLETE` naming the field and nothing is stored or sent. |
| F2 | Fixed without touching `safeCodes`. Refusals are decided in a check transaction under a throwaway key, so a refusal is never the stored answer for the athlete's key; the keyed reservation re-checks and, in the rare race, rolls back with `INVALID_INPUT` (409, retryable) and no receipt. |
| F3 | Fixed as far as the server can: `intersex` and `prefer_not_to_say` are reported as `sex_unsupported`, distinct from an unanswered field. Product decision recorded in the candidate: the laboratory's order format takes only M or F, so these athletes cannot be ordered for by this route until Alderley offers an alternative. The missing route to set a name is a separate ticket. |
| F4 | Fixed. 401, 403 and 404 from the vendor are a configuration fault: the order stays pending with a message for the operator and is never shown as rejected. Rejections are 400, 405, 406, 415 and 422. |
| F5 | Fixed. "Already exists" confirms an order only on a resend (attempt above one). On a first attempt it fails the order with "This sample identifier is already in use at the laboratory" and the identifier is abandoned. One prefix per environment is an operator instruction. Results arriving for a failed order (N8) remain a LAB-05 follow-up. |
| F6 | Backoff fixed: after a transient failure the next attempt waits one minute, doubling, capped at an hour; lists in between send nothing. Background recovery and a cancel route are not in this candidate; recorded as follow-ups. A stuck order still blocks a new one by design, until there is a cancel. |
| F7 | Fixed. The lease transaction returns only the attempt number; the payload stays in the dispatcher's closure. Probe P12 now asserts that no order operation receipt carries patient text. |
| F8 | TL decision: the order time stands in only when the phone sends no planned collection time, and the record says so (`sampleTakenAtSource`). Ingestion already prefers the laboratory's reported collection time on the sample. The phone should send a planned time when the booking flow exists. |
| N3 | Fixed: the place policy admits inserts only under `order:alderley:`. |
| N1, N2, N4 to N11 | Recorded. N1 (copy versus patient reference) is a decision before real data; N2 stands with the client rendering `detail` as text; N9 is declared in the candidate. |
