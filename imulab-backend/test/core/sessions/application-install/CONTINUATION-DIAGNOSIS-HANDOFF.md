# Failed continuation — read-only backend handover

11 October 2026. One bounded review of saved evidence and code only. No helper or
runtime implementation, managed call, credential request, test execution, recovery
write, new agent or retry. This handover does not authorize another attempt.

## Evidence binding

Evidence is retained at integration `5e208d3` under
`docs/technical-lead/sprint/evidence/core05-application-staging/continuation-*`.
Executed source is `e25c6b7bdcddeef9843366eb2bf678ed78717896`.
Read-only Git comparisons confirm no differences from accepted `b1111f6` in the
application-install helper, backend runtime, platform-e1 helpers or security tests.
No merge or shared TL-file edit was needed for this review.

- Run: `538e1270-6073-46e6-80e9-cfd44a9598d7`.
- Audit request: `7373e02f-9943-49d7-9a11-de57a4cd3bc3`.
- Approval bytes SHA-256: `1b8837199a3daa57d7cb0ef8f9421fc9c02fc91797e957aa84992279343ee888`.
- Result bytes SHA-256: `b7ef576335dfdda92b7376dba0d45626e05ac46e90aa77f931e41b2ed3ef91ae`.
- Reconciliation CSV SHA-256: `5cded0f4c4c8c492d1d8ec130fc4e6eedf866cc52b252f7a5a83ac4835f57843`.

All three hashes were recomputed from the saved Git blobs and match. Claim and
outcome bind the same approval/run/source, consumed state, result hash and exit 2.
The manifest/source file digest is
`f58e99306cb86e4e0d56c60968a118f3be3734206c558a349aa4cbe24b9ad6b9`.
The separate `continuation-manifest-startup-refusal-20261011.json` is not this
execution's result and must not be substituted as its cause.

## Established outcome

Exact-state owner preflight and temporary provisioning COMMIT succeeded. The
parent dispatched restricted proof and reported `RESTRICTED_PROOF/PROOF_FAILED`.
No verified backend tuple, completed proof or binding readback reached the parent.
That is not proof that no connection attempt or upstream backend existed.

Cleanup reached and acknowledged its own COMMIT: both named roles were disabled,
expired and password clearing acknowledged. With no recorded target, termination
performed zero checks. The following role-backend count was one, so
`binding-database.mjs:161` deliberately failed closed at `CLEANUP_OBSERVATION`.
Neither credential-denial attempt ran. This cleanup stopping condition is known;
it does not diagnose the earlier restricted failure or justify broad termination.

The saved read-only observation at `2026-10-11T21:49:29.044445+00:00` found both
roles disabled/expired, no related backend or matching guard lock, one original
user/approval and zero principal/mapping/audit/session. No recovery write was
performed. This establishes containment at observation time, not a completed
binding, observed former-credential denial or an indefinite pooler-cache guarantee.

## Smallest defensible failure window

Code references below are relative to
`imulab-backend/test/core/sessions/application-install/`, at executed `e25c6b7`.

1. `application-binding.mjs:69` delivers the private packet and collects bounded
   backend telemetry; `application-binding.mjs:162` runs host/private-packet/source/
   approval validation and constructs the lazy restricted pools.
2. `binding-proof.mjs:24` starts with the runtime role, not the operator. Its
   wrapped `pool.connect()` is at line 10; socket/identity observation is at line 16.
3. `binding-identity.mjs:14` checks TLS and configured routing. Lines 15–18 query
   and validate current role/database/PID/backend-start. Line 19 emits the first
   verified identity, before any application-name diagnostic or clock/bootstrap.
4. Emission calls `recordBackend` and `writeSync(4, ...)` at
   `application-binding.mjs:178`. A local verification/emission failure can precede
   any tuple reaching the parent.

With normal telemetry delivery, the absence of every tuple places the failure
before completion of the first runtime identity emission: worker preparation,
first runtime acquisition, socket verification, identity SQL/validation, or the
emission itself. The parent dispatch boundary also covers child spawn/delivery
errors. The saved report cannot select one exact operation from that window.
It does not establish a runtime-clock, operator-bootstrap or provider-API failure;
those normal paths require an earlier successful identity emission.

Malformed/oversized telemetry, interrupted delivery, bad child output or killed
child normally become `CHILD_FAILED`, not the observed `PROOF_FAILED`
(`application-binding.mjs:100`). This makes a normal child failure reply more
consistent with the result, but is not a saved child-phase diagnostic. Do not
claim a particular PostgreSQL error, failed password or TLS mismatch from it.

## Confirmed defect versus hypotheses

**Confirmed diagnostic defect:** `application-binding.mjs:191` reduces worker
preparation/driver/I/O failures to `PROOF_FAILED`, without the active child stage,
SQLSTATE or transport class. Known source/approval failures are also collapsed;
shared host/private-input `operatorCode` values are not retained by `safeCode`.
Line 197 overwrites even a previously specific failure if restricted pool closing
fails. The parent therefore preserves two separate phases, but its primary code
can still describe child teardown rather than the original failure. No operational
root cause is established by this evidence.

**Plausible, unconfirmed:** restricted pooler authentication/acquisition failure;
an identity-query error or timeout before emission; a local worker preparation or
telemetry-write failure; or a specific verification failure subsequently masked
by pool teardown. The one upstream role-backend count is compatible with a
restricted acquisition reaching the provider, but contains no role/PID/start
identity and does not establish successful client authentication. Attribution to
this child's first runtime attempt is an inference, not a recorded fact.

**Not supported as the explanation:**

- Different pooler labels alone: label differences are accepted, and diagnostics
  occur after first identity emission. No tuple was recorded here.
- Cleanup advisory-lock blockage: cleanup passed its guard and COMMIT before
  failing on the remaining-backend observation.
- Occupied-target rejection: exact-state preflight and provisioning committed.
- A permission/clock/bootstrap bug inferred solely from local tests passing:
  positive local orchestration uses disposable pools and an injected socket check,
  not the production-routed private worker path. That known evidence boundary is
  unchanged, not proof of managed compatibility.

## Smallest security-preserving next change — proposal only

Correct the diagnostic defect first; there is no evidence-grounded authentication,
TLS, privilege, SQL-clock or provider-routing fix to implement yet.

Add a bounded, fixed-enum worker stage/role record covering host guard, private
packet, source/approval, runtime acquisition, TLS/routing verification, identity
query/validation and identity emission. Preserve the original fixed failure class
separately from pool-close failure. Retain only explicitly allowlisted SQLSTATEs
or Node transport/I/O classes, otherwise `OTHER`; never serialize messages,
stack/detail/hint, SQL/parameters, passwords/verifiers, tokens or arbitrary labels.
Progress must remain available if a later child step or cleanup fails. Unverified
identities must never become termination targets.

**Exact missing diagnostic:** last completed child stage, failing child stage and
role alias, sanitized failure class/allowlisted SQLSTATE or I/O code, plus separate
restricted-pool-close outcome. For example, distinguish runtime connect rejection
from identity SQL rejection and FD4 emission failure without weakening any gate.
The saved receipts contain none of those distinctions, and this read-only review
cannot recover them retrospectively.

Backend engineer: use the pinned code/evidence above, preserve original approval
provenance and immutable history, and propose only the bounded diagnostic change
with focused local fault-injection coverage after implementation authorization.
Keep current TLS/CA/wire-user/current-role/database checks, exact PID/start/database/
role termination and explicit denial requirements. Do not grant broad statistics
or signal privileges, execute as owner instead of the runtime role, suppress the
remaining-backend check, reset the owner password or retry under consumed approval.
Any later managed observation/execution requires a separate explicit release.
CORE-05 and the phone milestone remain unaccepted; nothing is requested from the
user while QA/TL reviews this handover.
