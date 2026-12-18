# CORE-03 request rate and concurrency acceptance

30 September 2026. **ACCEPTED: the bounded local admission slice.** Whole CORE-03
remains open. This is executable backend protection with synthetic local evidence;
it is not a managed staging journey, trusted authentication or deployment sizing.

TL release and shared route classifier: **bb2fa9bbf303ef0e04c1e79fc322348832ea27a5**.
CORE source: **597361f909eca02ff72159e2a5f7169475c3c710**.
Integration: **9f2c6782d19215ab1d45100adcc71bf010ae8ff2** on codex/sprint-integration.
No CORE-05 candidate, main or deployment change is included.

## Result

The actual server creates one fixed-size controller shared by all connections.
Ordinary work has a combined eight-slot limit and a 120-token burst/refill of120
per minute. Login additionally has two slots and12 tokens/refill12 per minute;
the released AI/order/reconcile group has two slots,24 burst tokens and refill12
per minute. Health has its own bounded two-slot,120-token/refill120 pool. These
values are local/demo defaults; they are not inferred from a real provider SLA.

Admission checks run after origin/preflight handling and before body reads or
router dispatch. Rejected requests receive a fixed safe429/RATE_LIMITED envelope,
server-generated request ID, retryable:true, Retry-After and Cache-Control:no-store.
CORS behavior is preserved. No work is queued and no partial group/global budget
is consumed by a rejection. A disconnected or early-completed response cannot
free a slot until its underlying route work also settles. Release is idempotent.

The controller stores only four fixed buckets, with no caller-keyed maps or
cleanup timers. Query strings, changed client IDs, identity/forwarded headers
and equivalent router paths cannot create extra capacity. Monotonic refill and
invalid-clock handling fail closed. A hung operation retains its bounded slot;
provider cancellation/deadlines and distributed/per-principal limits remain
separate work. No automatic mutation retry or trusted proxy assumption was added.

## Independent review and evidence

CORE's task wrote two runtime files and three tests, then failed on usage after
317.650 seconds before commit/handoff. TL reviewed and preserved all five files
unchanged; no implementation or test repair was necessary. The five-file owner
gate passes. The preserved origin and held identity branches remain unchanged.

Evidence is in evidence/core03-admission/:

| Check | Result |
|---|---|
| Independent baseline on bb2fa9b, before admission | 0 passed /7 failed scenarios |
| Independent immutable candidate snapshot | 7 passed /0 failed scenarios |
| Admission regressions | 16 passed |
| Existing origin + transport regressions | 30 passed |
| Backend check, including existing CORE regressions | Passed;16 tests passed |
| Combined integration: independent origin / router error / transport | 20 /19 /6 passed, no failures |

The seven independent scenarios prove refill, quotas shared across route/ID
variations, finite global requests, health reservation, unfinished body pressure,
disconnect retention, origin ordering and atomic rejection. Every disposable
server/temporary dataset was removed, and store bytes and payload-safe logs were
verified. Only the AI function boundary was substituted; actual server/router
behavior ran, with provider transport blocked and no real credentials inherited.

candidate-snapshot.json pins the immutable archive base and exact runtime hashes.
The integrated runtime and all owner files match those hashes, so the seven
candidate scenarios were not needlessly repeated. The existing shared-server
regressions ran after integration. summary.json pins the probe, sources and
unchanged baseline/frozen artifacts. Owner command output is preserved in
owner-focused.txt and owner-backend.txt.

The local archive harness initially needed a Python-version-compatible extraction
call; this was corrected before running the candidate tests and affected no app
file. The regression permission review timed out before starting its command;
the one permitted retry succeeded. Neither issue is an unresolved app defect.

## Gates and cost

Whole CORE-03 remains OPEN: schema validation primitives are reserved for the
Symphony canary; complete route-specific registration, remaining domain error/log
controls and deployment/provider limits still require evidence. This acceptance
does not release LAB-04, CORE-12 or any CORE-05-dependent runtime. Canonical
security stays NOT PASSED:13 pass/A45 failures/300 blocked, no waiver. CORE-05
requires supported managed installation and actual provider lifecycle proof;
CORE-06/07 and FE-02 remain held. Main and production are untouched.

No extra service, vendor/model call from the test suite, reset, credit purchase or
model/plan change was made. The observed specialist duration is not a billable
time or cash measure. Task-attributable coding cost remains unknown. Symphony
general dispatch remains disabled; this delivery used the existing owner/TL
workflow and does not count as a Symphony-delivered ticket.
