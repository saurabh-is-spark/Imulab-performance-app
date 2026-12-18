# Local worker diagnostics — QA handoff

11 October 2026. Implements only `CORE05_WORKER_DIAGNOSTICS.md`. Normal merge
`e4188b4` retains integration `965aafb7ef211849d6df334f813efea916dd9b9c` and CORE
history. The full tree matched that integration before this correction. All new
changes are under `test/core/sessions/application-install/`.

## Reporting change

- Fixed stages/role aliases cover preparation, acquisition, socket verification,
  identity SQL/validation/emission, clock/bootstrap/empty-policy checks, completion,
  denial attempts and pool close. Unknown/unobserved points remain null.
- Each work/teardown lane records its active stage, last completed stage and first
  observed failed stage/error class. Nested unwinding cannot replace that first
  failure. Later genuinely completed steps remain observable, including any
  recovery already performed by accepted code; diagnostics add no retry policy.
- Child envelopes preserve the original work reason independently of pool-close
  failure. The parent retains both lanes under `workerDiagnostics.proof` and
  `workerDiagnostics.cleanupDenial`, alongside existing work/cleanup outcomes and
  partial acknowledgements. A failed second denial retains the first denial.
- Only explicit SQLSTATE, transport/I/O, TLS and helper classes are mapped; unknown
  classes become `OTHER`. No messages, stack, detail/hint, SQL/parameters, secrets,
  tokens or arbitrary labels are serialized.
- Compact numeric diagnostic frames have exact shapes, finite stage/role/class
  sets and matched start/completion/failure nesting. The final envelope must match
  observed IPC progress. Malformed, truncated, oversized or contradictory streams
  fail closed; an interrupted active stage is not called completed or failed by
  an invented worker observation.

The existing 4096-byte telemetry and stdout limits and eight-backend-identity
limit are unchanged. Diagnostic events cannot enter the backend-identity list or
authorize termination. Restricted worker entry still checks the clean host before
reading private input, now inside the diagnosed worker rather than an earlier
duplicated check. The test fixture is a separate executable, not a managed CLI
option or fallback. `exchangeRestricted` is the same IPC collector used in normal
delivery and the synthetic subprocess tests.

TLS/CA/host/wire-user/current-role/database checks, source/approval pins, one-use
ledger, exact PID/start/database/role cleanup, denial rules, SQL operations,
budgets and accepted runtime/provider behavior remain unchanged. Shared files,
dependencies, privileges, migrations, startup and routes are untouched.

## Exact local evidence

**8 focused diagnostic tests passed, 922.124 ms; 2 affected existing unit tests
passed, 54.272334 ms. No failures/skips.** Initial checks also passed; subsequent
focused additions covered parent propagation and partial denial. No failure
history was discarded. `git diff --check` passed.

```sh
ulimit -S -c 0 && ulimit -H -c 0
node --test imulab-backend/test/core/sessions/application-install/worker-diagnostics.test.mjs
node --test --test-name-pattern='child output and raw errors|pooler cleanup requires' imulab-backend/test/core/sessions/application-install/binding.test.mjs
```

Actual subprocess envelopes/FD4 delivery cover acquisition, socket, identity-query,
validation and emission failures; redaction/unknown classes; original plus teardown
failure; teardown-only failure; interrupted/malformed/oversized/contradictory IPC;
successful proof and denial; and parent-report partial evidence. The real
restricted-worker entry also fails its synthetic source pin before creating pools,
with that stage propagated through the production collector.

The actual `proveRestricted` path, accepted clock/bootstrap/empty-policy functions
and both diagnostic pool-close stages run with synthetic SQL/socket objects:
**2352/4096 telemetry bytes; 361/4096 stdout bytes** for the complete success path.
This tests the added framing budget, not real database/TLS/provider compatibility.
Network guards remain empty; no managed request, live credential, PostgreSQL
cluster, new dependency, broad suite or new agent was used. Unrelated accepted
evidence is reused.

## Changed code/test SHA-256

Paths below are relative to this directory. The handoff itself is pinned by its
correction commit; no executable approval or new managed source bundle was issued.

| File | SHA-256 |
| --- | --- |
| `application-binding.mjs` | `8dc3de04fbc6e1b7ef10f5c7a54a7813a3de50b1d16f6d27280f2a480a8fdd70` |
| `binding-diagnostics.mjs` | `f51bc936cbdefc418768806c3f586cfc35f8664f1e817e8847a833c31ca088ca` |
| `binding-identity.mjs` | `0580940e43ac9a24630ceb5dfb4efd2e59ea630d265834e3832edfa2e4c3515a` |
| `binding-proof.mjs` | `0ffabd1d9b5657bdce33768f3f84b68c5ecc83010f79796a239868e19cdf11c7` |
| `binding.test.mjs` | `8384612f461b9a3112f00079a95fbdfd7f37f285fa241e990228903683881e37` |
| `worker-diagnostics-fixture.mjs` | `dc9f465f732d0c4506e2c375f0c9a5b2723e1c18ff1458fc7eeadfcceebd0256` |
| `worker-diagnostics.test.mjs` | `acda90b4147eab27ccdd0043ebf3e6d2b9ec8e6b46cdad84eef49c1a1f6f8dd9` |

Independent QA must review before TL integrates. Both historical managed failures
and consumed approvals remain unchanged. Their operational cause is **not proven**
by these synthetic failures. CORE-05 remains unaccepted; this correction releases
no managed attempt, credential prompt, recovery mutation or automatic retry.
