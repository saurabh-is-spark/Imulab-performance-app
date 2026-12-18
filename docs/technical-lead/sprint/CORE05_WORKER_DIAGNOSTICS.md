# Bounded local worker-diagnostic correction

11 October 2026. The user instructed TL to continue after the failed continuation
and completed CORE/QA review. This grant covers the confirmed local reporting
defect only. Both managed runs and consumed approvals remain failed/consumed.
No managed attempt, credentials, new resource or spending commitment is released.

CORE may edit only helper modules, focused tests and a handoff under
`imulab-backend/test/core/sessions/application-install/`. Start from current
accepted integration using a normal merge that preserves existing history.
Keep shared terminal/ledger code, dependencies, runtime, routes, migrations,
provider configuration, role privileges and frozen semantics unchanged.

Implement the smallest correction identified in diagnosis `9dfdd0c`:

- Track fixed-enum worker stages and role aliases through preparation, first
  restricted acquisition, socket verification, identity query/validation/emission,
  proof completion and teardown. Distinguish the failed stage from the last
  completed stage; report unknown/unobserved accurately.
- Preserve the original child failure and separate pool-close failure. Keep the
  existing independent parent work/cleanup outcomes and partial acknowledgements.
- Allowlist only necessary fixed SQLSTATE or transport/I/O error classes. Unknown
  classes become OTHER. Never serialize raw messages, SQL, parameters, stack,
  detail, hints, credentials, tokens, arbitrary labels or error-object properties.
- Carry diagnostic progress through bounded, strictly validated child output/IPC.
  A child interruption or transport failure must not fabricate later completion.
  Keep existing byte and identity-count limits; diagnostic events never authorize
  connection termination or become trusted backend identities.
- Preserve strict TLS/CA/host/wire-user/current-role/database binding, exact
  recorded PID/start/database/role cleanup, original approval provenance and
  one-use execution. Add no fallback, retry, broader grant or weaker denial rule.

Run only focused local fault-injection checks for the new reporting distinctions,
redaction/unknown errors, malformed diagnostics, original-error preservation when
teardown fails and interrupted telemetry. Exercise the actual child-envelope/IPC
boundary locally where needed so the tests establish propagation, not just a
formatter's output. Use synthetic values and no external network, managed project,
real credentials or broad provider/runtime suite. Reuse unrelated accepted evidence.

Return one scoped commit with exact tests/results, changed-file hashes and a short
handoff. Keep any initial failure history. Do not infer the original operational
cause from local fault injection or claim managed compatibility/CORE-05 acceptance.
Independent QA must review before TL integrates. TL then records any exact next
evidence gap; this local grant does not approve another password prompt or run.

## Candidate and separate read-only permission observation

CORE `92e8544` is independently ACCEPTED by QA `e2c9058`, integrated as
`b102496`/`320ee72`. TL verified all eight changed file hashes against QA, and the
three catalog-observation receipts below. Ten focused local tests passed and were
reused without QA/TL execution. Complete synthetic proof telemetry is 2352/4096
bytes and stdout 361/4096 bytes. This is local diagnostic evidence, not a new
managed result. The runtime/client, shared private-input/ledger, source policy,
provisioning/cleanup, privileges, launcher and dependencies are unchanged.

Work now records the failing child step and allowlisted error class separately
from teardown, with bounded validated IPC and accurate unobserved/interrupted
states. The historical operational cause cannot be reconstructed from the old
receipts. Both managed failures and consumed approvals remain unchanged. This
acceptance creates no managed approval window, password request or automatic retry.
The isolated execution checkout remains pinned to the historical executed source;
no unreviewed execution package has been silently substituted.

TL separately made one catalog-only read-only staging observation at
`2026-10-11T22:18:15.143872+00:00`, without authentication attempts, role changes,
SET ROLE, credentials or application queries. Both roles remain NOLOGIN. For each,
the database reports CONNECT, pg_catalog USAGE, pg_stat_activity SELECT, and
EXECUTE on pg_stat_get_activity(integer), pg_backend_pid() and current_database()
as true. No missing listed grant is established and no privilege expansion is
justified. This does not prove the restricted connection, its actual identity
query, historical permissions or the operational cause of either failed run.

Exact source export: `Supabase Snippet Untitled query (10).csv`, SHA-256
`387e9fa897880e95fa4bde56216811eeafd7cf880750f6c215cf1126f2fe7ad7`.
Original CSV, parsed JSON and exact SQL are retained as
`evidence/core05-application-staging/connection-permissions-20261011.*`.
The SQL uses BEGIN READ ONLY and ROLLBACK. CORE/QA performed no managed call.
