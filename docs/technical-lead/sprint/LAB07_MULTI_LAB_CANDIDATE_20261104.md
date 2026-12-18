# LAB-07 candidate: ordering for more than one laboratory

4 November 2026. Branch `claude/core06-lab`. Independent QA: `docs/release/LAB07_MULTI_LAB_QA_REVIEW_20261104.md`, ACCEPT WITH CONDITIONS; F1, F2, F3, F5 and N6 fixed, F4 decided (see the TL disposition there). Depends on LAB-06 (`bb2b2a5`, QA accepted with conditions). Motivation: Eurofins is to be integrated beside Alderley; the order flow, policies and configuration readers assumed one laboratory.

## In plain language

Before this change the server could only ever order from Alderley: the order flow had the laboratory's name as a constant, the athlete's policy only allowed Alderley order records, the configuration readers only read Alderley's variables, and when two laboratories were configured their service policies silently overwrote each other. After it, a laboratory is a row in one table, an order transport (how to build its order, send it and read its answer), a results adapter, and catalogue entries that name it. Alderley's behaviour is unchanged, byte for byte on the wire.

## What changed

| File | Change |
| --- | --- |
| `src/lab/labs.mjs` (new) | `KNOWN_LABS` table: `labId`, `integrationId`, `envPrefix`, each unique (QA F1, F2). `assertLabTable` validates any table, including test-only ones. |
| `src/lab/config.mjs` | `readLabIntegrations(env, labs)` reads `<PREFIX>_WEBHOOK_SECRET` and `<PREFIX>_CALLBACK_IPS` per row. Alderley's names unchanged. |
| `src/lab/orderTransport.mjs` | `readLabOrderConfig(env, labs)` reads `<PREFIX>_ORDERS_URL`, `_API_KEY`, `_SAMPLE_PREFIX` per row, all or none per laboratory. Alderley's payload, header and answer classification moved into `alderleyOrderTransport`; `ORDER_TRANSPORTS` maps lab to transport. `createOrderSender` takes `transports`, refuses a configured laboratory without one, bounds every answer a transport returns (QA F3), and exposes `labIds`, `integrationId`, `payload`. `orderPayload` and `SAMPLE_ID` still exported for the first-order tool. |
| `src/lab/orderCatalog.mjs` | Every entry names its `labId`. `catalogEntry(panel, catalog)`. |
| `src/validation/orderPlace.mjs` | `orderablePanels(catalog)` validates a catalogue; `validateOrderPlace(body, { panels })` narrows to it. Default unchanged. |
| `src/auth/orderPolicy.mjs` | `createOwnOrderPolicies({ profileCollection, labIds })` admits inserts under `order:<lab>:` for the configured laboratories only. Dispatch policy unchanged. |
| `src/auth/applicationOrders.mjs` | No laboratory constant. The lab comes from the catalogue entry on place and from the order identifier on dispatch; the service actor is built per lab with the sender's `integrationId`; payload via `sender.payload(lab, ...)`; list dispatches only orders whose laboratory is configured. Optional `catalog` (tests). |
| `src/auth/applicationSession.mjs` | Passes the sender's `labIds` to the own-order policies; accepts `orders.catalog` in local-test mode only. |
| `src/application.mjs` | `policiesByLaboratory`: service policies are composed per laboratory and answered by the acting principal's laboratory; previously a second laboratory's `lab.order.dispatch` and ingest policies replaced the first's. Substitute `transports` and `catalog` accepted in local-test mode only, like `fetchImpl`. |

## What is unchanged

Alderley's environment variable names, record identifiers (`order:alderley:…`, `raw:alderley:order:…`), the seven-field payload, `x-api-key`, answer classification, backoff, lease, idempotency, refusal codes, the route table, the first-order tool and its documents. No migration. No frozen contract touched.

## Evidence

- `test/core/lab/orders.test.mjs`: 6 existing tests pass unchanged plus 2 new: configuration for two laboratories (own variables, partial set refused naming the right variable, duplicate row refused, sender refuses a laboratory without a transport) and HTTP ordering with a synthetic second laboratory "northlab" (different payload shape, bearer header, answer codes, `IMUNTH` namespace, own fence) beside Alderley in one server: 503 when its laboratory is unconfigured with no record; each order gets its own payload, header, namespace, record prefix and dispatch receipt; a closed `integration:northlab` fence stops only northlab.
- `test/core/lab/qa-probes/lab-orders-probes.test.mjs`: 14 pass; the policy probe now passes `labIds: ["alderley"]` (signature change, behaviour asserted unchanged).
- Full backend run on disposable PostgreSQL 17.6: 739 tests, 729 pass, 10 fail. The same 10 fail on the committed tree with this change stashed: operator-package source-pin tests and two 5-second entrypoint timeouts, pre-existing and unrelated.

## Not done, for the Eurofins work

- No Eurofins row, transport, adapter or catalogue entry exists; nothing is known about their API yet.
- Results ingress (`labIngress`, `labOrderHandlers` default `DEFAULT_LAB_ID`, `check.mjs`) still uses the adapter registry and was not changed here; the prototype `labOrderHandlers` path is outside the reviewed server.
- One open order per athlete across all laboratories (unchanged LAB-06 rule); whether two laboratories may have open orders at once is a product decision.
- The phone's `ordersApi` does not know laboratories; the order view already carries `labId`.
