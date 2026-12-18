# QA: bounded worker diagnostics

11 October 2026. **ACCEPTED as a local diagnostic correction; no concrete blocking finding.** Reviewed CORE `92e8544d6c9c8f7413850ad061b40d36a92cf80b` under grant `965aafb7ef211849d6df334f813efea916dd9b9c`, including its handoff and focused test source. This is not managed execution approval or evidence of the operational cause of either historical failure.

## Integrity and scope

Independently verified that normal merge parent `e4188b46e5682ec55e22d857114c1a6510037f01` preserves CORE/integration history and has the exact whole-repository tree of `965aafb`. All eight changed files are confined to `imulab-backend/test/core/sessions/application-install/`, match the clean CORE HEAD/worktree, and pass patch whitespace checks. Every handoff code/test hash matches immutable Git. Independently calculated SHA-256 pins, relative to that helper directory:

| File | SHA-256 |
| --- | --- |
| `application-binding.mjs` | `8dc3de04fbc6e1b7ef10f5c7a54a7813a3de50b1d16f6d27280f2a480a8fdd70` |
| `binding-diagnostics.mjs` | `f51bc936cbdefc418768806c3f586cfc35f8664f1e817e8847a833c31ca088ca` |
| `binding-identity.mjs` | `0580940e43ac9a24630ceb5dfb4efd2e59ea630d265834e3832edfa2e4c3515a` |
| `binding-proof.mjs` | `0ffabd1d9b5657bdce33768f3f84b68c5ecc83010f79796a239868e19cdf11c7` |
| `binding.test.mjs` | `8384612f461b9a3112f00079a95fbdfd7f37f285fa241e990228903683881e37` |
| `worker-diagnostics-fixture.mjs` | `dc9f465f732d0c4506e2c375f0c9a5b2723e1c18ff1458fc7eeadfcceebd0256` |
| `worker-diagnostics.test.mjs` | `acda90b4147eab27ccdd0043ebf3e6d2b9ec8e6b46cdad84eef49c1a1f6f8dd9` |
| `WORKER-DIAGNOSTICS-HANDOFF.md` | `2e8e3ae6d7b453abe6ae5c299f24b0a031d0a577e197808d64389c67b6d3fab4` |

Runtime/provider modules, dependencies/lockfile, shared terminal/ledger/private-input utilities, migrations/grants, policy, database provision/readback/cleanup and launcher are unchanged. Instrumentation preserves the existing SQL, connection checks, deadlines, credential-denial criteria, source/approval pins and single-use execution boundary. The worker host check moves inside diagnosed execution but still precedes private-packet reading and pool creation. No managed CLI test option, retry, privilege expansion or fallback is added.

## Diagnostic assessment

- **Redaction:** stages and role aliases are fixed enums. Only explicit helper, SQLSTATE, transport/I/O and TLS classes are mapped; unknown codes become `OTHER`. No raw message, stack, SQL, parameter, detail/hint, arbitrary label or error-object payload enters the diagnostic snapshot. Existing safe top-level reason handling remains.
- **Progress and failure:** work and pool teardown have separate active, last-completed and first-failure records. Matched nested events preserve the first observed failure through outer unwinding. `diagnosedReply` preserves the caught work reason when a later pool close fails; teardown-only failure remains a failed outcome. Both pools still receive their close attempt. Subsequent genuinely completed steps can update last-completed without erasing the first failure; it is not necessarily the step immediately preceding that failure. This changes reporting, not accepted runtime recovery policy.
- **IPC:** exact frame shapes, integer enum indices, role/stage compatibility, error-class allowlisting, bounded nesting and matching completion/failure events are validated. The production collector compares the final diagnostic envelope with its observed FD4 snapshot. Success requires the appropriate proof/denial completion, completed operator pool close, no active stage or teardown failure, and the unchanged exact proof shape. Truncated, oversized, malformed or contradictory data fails closed. Interruption can retain an active stage with no observed failure/completion; it does not invent a later worker event. A historical work failure can coexist with eventual success only as retained diagnostic history after completed work, not as a new retry authorization.
- **No cleanup authority:** diagnostic frames route to dedicated accumulators, never the backend-identity list. Identity records still require the verified TLS/wire/database/current-role path and exact record validation before emission; application labels remain diagnostic only. Termination still uses the unchanged recorded PID/full-start/database/role predicate. A stage such as `IDENTITY_EMIT`, an error class or a permission flag is not a termination target.
- **Parent evidence:** proof and cleanup-denial worker snapshots are separate from parent primary/cleanup failures. Existing provisioning/cleanup acknowledgements, completed readback and partial denial count survive later worker failure. No diagnostic event substitutes for an actual credential denial or relaxes the cache/containment boundary.

## Reused local evidence

Reused CORE's reported **10 passing tests**, zero failures/skips: eight focused diagnostics tests in **922.124 ms**, plus two affected existing unit selections in **54.272334 ms**. Owner execution is not relabeled QA execution. Reviewed assertions cover actual child envelopes/FD4 transport for acquisition, socket, identity query/validation/emission, unknown-error redaction, original-plus-teardown and teardown-only failures, interrupted/malformed/oversized/contradictory streams, successful proof/denial, and parent partial evidence. The actual restricted-worker entry's negative source gate propagates through production IPC before pools open.

The complete synthetic proof/close path reports **2352/4096 telemetry bytes and 361/4096 reply bytes**. It exercises accepted clock/bootstrap/empty-policy functions with synthetic SQL/socket objects, not real TLS/database/provider compatibility or every possible retry path. Existing byte and eight-identity limits remain fail-closed. The handoff reports initial checks also passed, empty network guards and no PostgreSQL cluster/broad suite. No distinct concrete risk justified an additional QA execution; unrelated accepted evidence is reused.

## Separate catalog observation

Independently reconciled committed TL export `b514d052b7d53cc7d41bba264ac87b7aa623bc76`, files `connection-permissions-20261011.*` under `docs/technical-lead/sprint/evidence/core05-application-staging/`:

| File type | SHA-256 |
| --- | --- |
| Original CSV | `387e9fa897880e95fa4bde56216811eeafd7cf880750f6c215cf1126f2fe7ad7` |
| Parsed JSON | `78d2004520a99af89c67837515fa5426fb392388ab493ebd4e0446911173e3fe` |
| Saved SQL | `4c47107c4eb49df5028f9dd8b36755803de066b49035a8d87d5725c825e97af4` |

The decoded CSV agrees exactly with the JSON. At **2026-10-11T22:18:15.143872+00:00**, database/observer `postgres`, both restricted roles have `can_login:false`. For each, all six reported privilege checks are true: database CONNECT, pg_catalog USAGE, pg_stat_activity SELECT, and EXECUTE on pg_stat_get_activity(integer), pg_backend_pid() and current_database(). Saved SQL is catalog-only `BEGIN READ ONLY` through `ROLLBACK`, with no SET ROLE, activation, grant or application mutation.

This rules out a missing listed privilege at that observation only. It does not establish restricted-role authentication, successful identity-query execution or visibility, historical permissions, termination rights, or either failed run's cause. It justifies no privilege expansion. The export does not refresh backend/password/cache containment evidence. TL performed the observation; QA only reconciled saved bytes.

**Both managed runs remain failed and their approvals consumed. The original operational cause remains unproven; CORE-05/QA-02 and phone acceptance remain gated. QA ran no tests, helper/manifest, managed calls or private-input operations, created no agents and changed only this report.** No credential prompt, recovery mutation or additional managed attempt follows from local acceptance.
