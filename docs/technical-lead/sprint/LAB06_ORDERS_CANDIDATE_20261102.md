# LAB-06 candidate: truthful, retry-safe laboratory ordering, 2 November 2026

Branch `claude/core06-lab`, on top of the CORE-06, LAB-04 and LAB-05 candidate. Local scope only: disposable PostgreSQL 17.6, a scripted stand-in for the vendor, no network. Nothing here has sent an order to Alderley, touched staging, a credential or a phone. Status: QA ACCEPT WITH CONDITIONS (2 November); fixes applied and re-verified; recorded for TL acceptance at local scope.

## What was built

**Routes.** `POST /clients/:clientId/orders` places an order for the athlete's own account; `GET /clients/:clientId/orders` lists them. Both are classified `protected` and need role `client` and the capability `blood.order` (granted like `blood.read`, deny by default). The route's client identifier must equal the authenticated subject; anything else is 404. The prototype's `POST /clients/:clientId/panels`, which minted a panel on order, stays closed (503 `CAPABILITY_UNAVAILABLE`).

**Reserve before send.** `src/auth/applicationOrders.mjs` commits an order record first, with a server-minted sample identifier in the configured namespace (`<PREFIX>-<12 characters>`, 32 unambiguous characters, no special characters, within the vendor's 64-character limit). The order carries the session subject as `clientId`, which is the identifier the blood routes and inbound ingestion use (QA condition F5 from the previous review). The request's `idempotencyKey` is the operation key: an identical retry, even concurrent, replays the stored answer and never calls the vendor again; the same key with a different request is 409 `IDEMPOTENCY_CONFLICT`. While an athlete has an open order (pending or sending) a second order is refused with 409 `ORDER_IN_PROGRESS`.

**Nothing fabricated.** The seven order fields of the integration pack come from records: the name from the user record, date of birth and sex from the athlete profile (`female` is F, `male` is M). If any is missing the request is 409 `PROFILE_INCOMPLETE` naming the missing fields, and nothing is stored or sent. The prototype's defaults (`01/01/1990`, `M`) are not used. An athlete whose profile sex is `intersex` or `prefer_not_to_say` cannot be ordered for by this route, because the laboratory's order format takes only M or F; that is a product decision recorded here, not a technical gap.

**Sending as a service, behind the fence.** The send runs as the laboratory integration's service principal (`src/auth/orderPolicy.mjs`, `lab.order.dispatch`), through the same service authority and the same `integration:alderley` fence as inbound callbacks, so the operator's off switch stops orders too. The athlete's session can place and list but cannot update an order or write a payload. Each attempt leases the order (`sending`, 30 seconds), records the exact payload in `raw_payloads` (direction outbound, kind order), calls the vendor once with the key in `x-api-key` only (vendor answer 1), then records the answer against the same attempt (kind order_ack). A later attempt that took over an expired lease owns the record; the earlier one cannot overwrite it.

**Truthful states.** The vendor's documented answers (answer 5) decide the state: 201 is `ordered`; on a resend, 409 "already exists" is also `ordered`, marked `confirmedBy: vendor_duplicate`, because only this server's earlier send can be what the vendor remembers; on a first attempt a 409 fails the order and the identifier is abandoned; 400 to 499 other than 408 and 429 is `failed` and never shows as ordered; 429, 5xx, a timeout or a network failure leaves the order `pending` and never marks it failed. A pending order is resent by the next list or place request once its lease has expired, with the same reserved identifier. A 401, 403 or 404 from the vendor means our key or address is wrong: the order stays pending with an operator message and is never shown as rejected. A pending order is resent by the next list or place request once its backoff has passed (one minute after the first failure, doubling, capped at an hour), with the same reserved identifier. The vendor gets at most half the request budget, so a slow laboratory leaves a visible pending order instead of a failed request. Every revision is in `record_history`: pending, sending, ordered.

**Configuration.** `src/lab/orderTransport.mjs` reads `ALDERLEY_ORDERS_URL` (absolute https), `ALDERLEY_API_KEY` (16 to 512 characters, not a placeholder) and `ALDERLEY_SAMPLE_PREFIX` (3 to 12 upper-case letters or digits). All three or none; a partial or invalid set refuses to start, and with none the routes answer 503. The prefix is the record of IMULAB's chosen synthetic namespace that the vendor answers asked for. The key lives in the sender's closure and appears in no record, response, log or SQL.

**Catalogue.** `src/lab/orderCatalog.mjs` lists ProEdge, StrongState and PowerForm with the prototype adapter's test-panel codes. These have not been confirmed by Alderley as orderable panels and prices are not approved production facts; every price is 0. The phone's catalogue variants ("StrongState: Drive") map to the family name.

**Phone.** On `claude/iphone-build`, `services/ordersApi.ts` checks the shape of every answer and never assumes a state; `placeLabOrder` in `services/api.ts` uses the server route in server mode with one idempotency key per tap, and the legacy best-effort mint otherwise. The order screen now places the laboratory order first and only opens checkout when the order is ordered or pending; a refusal (profile incomplete, order in progress, not granted) or a laboratory rejection is shown in plain words and checkout does not open.

## What this does not do

- No order is cancelled or withdrawn; the vendor has not said how (follow-up question 2 in the vendor answers).
- No reconcile route and no operator view of pending or failed orders; the record and history are the evidence.
- The planned collection time defaults to the order time when the phone does not send one; the phone does not send one yet.
- Payment is not linked to ordering (COM-10). The phone still opens the external checkout after the order.
- Operation 2's pinned source is not this branch; merging to `claude/integration` requires re-pinning and a QA re-check.

## Independent QA and dispositions

`docs/release/LAB06_ORDERS_QA_REVIEW_20261102.md`: ACCEPT WITH CONDITIONS at local scope, no blocking finding, no cross-athlete access, credential leak or route bypass; concurrent placements and lists always gave one order and one vendor call. Eight SHOULD FIX findings. Fixed: present-but-invalid patient data refused before storage (F1); refusals kept out of the idempotency receipt (F2); unsupported sex answers named as such (F3); vendor 401/403/404 treated as our configuration fault, never a rejection (F4); a first-attempt "already exists" fails the order instead of confirming it (F5); one-minute doubling backoff capped at an hour (F6); patient payload kept out of the operations receipt (F7); place policy narrowed to this laboratory's prefix (N3). Decided: the order time stands in for a missing planned collection time and is marked as such (F8). Follow-ups recorded: background recovery and a cancel route; results arriving for a failed order; whether orders should reference a patient record rather than copy fields before real data; a route for the athlete to set their name. The full table is appended to the review.

## Evidence

- New: `test/core/lab/orders.test.mjs` (configuration and payload; refusals including unsupported sex, unsendable name and key reuse after a refusal; place once with replay, conflict, cross-athlete and results read-back; rejection, transport failure, configuration fault, backoff, first-attempt duplicate and resend; timeout, crash recovery, fence and restart). 6 tests. QA's `test/core/lab/qa-probes/lab-orders-probes.test.mjs`: 14 probes, updated to assert the fixed behaviour.
- Changed expectation: `test/core/sessions/route-table.test.mjs` accepts the `orders` handler name.
- Full run after the fixes (sessions, persistence, core, request validation, lab, core lab and QA probes): 332 tests, 332 pass, 0 fail, disposable PostgreSQL 17.6, no network attempts.
- Client: `test/transport/orders.test.mjs` (2 tests); 26 transport tests pass; `npx tsc --noEmit` clean.

## Operator needs before any staging use

In addition to the CORE-06 candidate's list:

1. `ALDERLEY_ORDERS_URL`, `ALDERLEY_API_KEY` and `ALDERLEY_SAMPLE_PREFIX` in the server's private environment. The key that appeared in chat should be replaced by Alderley before live use. Record the chosen prefix (suggested `IMUSYN` for synthetic orders) with Alderley before the first order.
2. `blood.order` granted to the pilot athlete, with `blood.read`.
3. The pilot athlete's profile must hold a date of birth and sex, and the user record a first and last name.
4. The first synthetic order is a bounded release: one order, recorded acknowledgement, reconciliation before any retry, as the 9 October handoff requires.
