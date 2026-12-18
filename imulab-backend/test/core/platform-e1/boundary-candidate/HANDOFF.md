# CORE-05 local boundary candidate

10 October 2026. **Local experimental evidence only; not CORE-05 acceptance or
permission to change D-02/D-03.** Isolated branch
`codex/core05-boundary-candidate` remains based on integration
`40fa1e8926393dfdd181776989018ad40b831678`. TL's preserved incomplete checkpoint
is `071070b84a383fe895b49bb5bb6624eb4d36717a`. No integration mutation or merge.

## Changed files (this directory only)

- `candidate.mjs`: test-only authorization and bounded provider/client wrapper
  around the existing CORE-04 repository, not a new runtime identity service.
- `fixture.mjs`: existing disposable-cluster helper and local ES256 fixture;
  injected exact-token/session provider, SQL fixture activation/revocation.
- `fixture.sql`: minimal synthetic principal/session state and STABLE SQL-reader
  comparison. No production migration or schema registration.
- `hook-proposal.sql`: local-only Auth-invoker hook proposal with separate
  non-login owner, fixed search path, exact user/session binding and narrow ACL.
- `candidate.test.mjs`: one focused suite, four evidence groups.
- `verifier-errors.test.mjs`: six focused verifier-error mapping regressions.
- `local-only.mjs`: denies external network; only private helper Unix sockets.
- `results.json`: observed final run, source hashes, cleanup and limitations.
- `BLOCKED.md`: original missing-tools observation marked historical/resolved.
- `HANDOFF.md`: this report.

## Actual focused execution

From the worktree root:

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test --test-concurrency=1 imulab-backend/test/core/platform-e1/boundary-candidate/candidate.test.mjs
```

Prior SQL run at `0ead556`: **69 passed, 0 failed/cancelled/skipped**, 3104.275042 ms; 64 leaf
cases plus four groups and the containing test. Actual PostgreSQL **17.6**
(`170006`), Node **24.13.0**, TL-restored `pg` **8.23.0**. The helper uses real
checked-out clients and SERIALIZABLE transactions. No SQL behavior is mocked.
The provider alone is injected; all credentials and protected records synthetic.
Execution used the released local shared-memory escalation, not managed access.

The first run had three failing retry leaf cases (six failed nodes including
parents): a fixture UPDATE omitted the existing required revision increment and
was correctly rejected with SQLSTATE 23514. The test fixture was corrected;
forced-retry cases now explicitly observe actual 40001. The second run passed
66/66; three pre-COMMIT expiry cases were then added and the final 69/69 passed.
No unrelated or managed suite was run. `git diff --check` passed.

Tool provenance is TL's
`docs/technical-lead/sprint/evidence/core05-boundary-local/tooling-restoration-2026-10-10.json`
in the integration checkout. The specialist did not install dependencies or
alter that evidence. Its tool lock SHA-256 is
`6e725fd3083a3db2d2ff81e0767a27d2a785eeed4b0fdc56683f54c64194aa03`.

## QA verifier-mapping correction

QA reproduced two classification defects in `0ead556`: the shared
`verifyProbeJwt` emits `probeCode`, not `code`, so unknown signing keys and
unavailable JWKS were incorrectly returned as 401. These are error-mapping
defects, not authorization bypasses. The candidate now maps only the verifier's
explicit `probeCode: INVALID_CREDENTIAL` to 401; all other thrown verifier
failures, including internal/unknown failures, map to safe 503
`AUTHENTICATION_UNAVAILABLE`. The shared probe is unchanged.

Executed once after the correction:

```sh
node --test imulab-backend/test/core/platform-e1/boundary-candidate/verifier-errors.test.mjs
```

**6 passed, 0 failed/cancelled/skipped**, 45.079625 ms. The three classified
cases use actual `verifyProbeJwt` error objects; the other three cover internal,
unknown-probe and wrong-error-namespace failures. Every case asserts zero pool,
provider and protected-work calls, plus safe error text. No SQL cluster or
external network was used. The prior 69-test SQL suite was deliberately not
rerun for this bounded correction; its results remain tied to `0ead556`.
`results.json` identifies that SQL source separately from the updated source
hashes and the six current regression results. All acceptance holds remain.

## Findings

| Provider logout schedule | Actual SQL-reader outcome | Fresh online outcome |
| --- | --- | --- |
| No logout (positive control) | allow | allow |
| Acknowledged before SQL snapshot | deny | deny |
| After snapshot, before boundary check | allow/commit | deny |
| After final successful check | allow/commit | allow/commit |

These outcomes are observed, not a commit-atomic bridge assumption. The initial
online verification precedes every SQL attempt in both variants. Each retry uses
the same token, reverified with a new provider check; no refresh substitution.
Online mode also checks protected read/write, admission, publication, replay and
commit. Logout after a read observation is denied at the next write check.

The SQL principal/capability/assignment fixture and identity/worker fences remain
authoritative. A concurrent fence change produces a fresh transaction attempt.
Revocation-before-admission denies; admission-before-revocation may permit the
already-admitted synthetic send but denies publication/replay. An actual queued
revocation waits while the transaction holds its fence during the injected
provider call: a real lock-duration concern, not reversed commit ordering.
Expired admitted leases remain `reconciliation_required`; stale workers fail.
All protected-result replays remain denied even with current authority.

Revoked/expired tombstones cannot be overwritten by fixture activation/refresh.
Initial activity uses the original anchor. Exact JWT, idle-30-minute and
absolute-12-hour equality boundaries deny, including after provider waits and
immediately before COMMIT. Trusted time is re-read after a real lock wait;
pre-COMMIT checks use the pre-activity-update deadline, not a renewed idle budget.

Provider calls default to 100 ms, the complete request to 2000 ms across attempts
and pool waits; the queued-revocation case allows 500 ms per provider check.
The request abort, provider timeout, PostgreSQL transaction timeout and discarded
broken/late clients bound waits. Unknown responses/outages/lost transactions
yield safe 503; known invalid credentials 401; policy/worker denial 403.
Late completion cannot revive work. Confirmed 40001 retries stop at three.
Lost COMMIT acknowledgement yields `COMMIT_OUTCOME_UNKNOWN`, retaining the
observed single durable operation without automatic replay or duplicate work.

The invoker hook reads only the exact `auth.sessions` id/user creation timestamp,
rounds down to milliseconds, changes no existing standard claims, and fails
closed for missing/null/mismatched/invalid metadata. Source/anchor continuity,
new-device distinction, refresh/MFA-shaped events and restart are exercised.
An emulated Auth transaction sees its new uncommitted row; rollback removes it.
Runtime/anonymous invocation and runtime Auth-table reads are denied.

## Cleanup and limits

Each run stopped its cluster and asserted the cluster/socket directory removed.
Every leaf case checked for leftover active SQL transactions. Final separate
helper-directory inventory was empty; the network guard recorded zero external
attempts. Tool binaries remain for reviewed reuse. No managed calls, password entries/reads,
runtime/shared/probe/frozen edits, extra agents, deployment or automatic merge.

No additional allow/security-ordering counterexample was observed in the
bounded schedules. **This is not general cross-store equivalence.** In particular:

- The SQL baseline executes the held reader's ordinary STABLE selection shape
  using a synthetic privileged fixture owner. It does not install or retest the
  held bridge's guard/installer, RLS or managed PUBLIC/membership constraints.
- The double's `sessionId` is an assertion about the exact requested token,
  not a claim that Supabase `/user` returns that field. A real adapter must prove
  this coupling and current session authority; user identity alone is insufficient.
- The local verifier reuses `verifyProbeJwt` and synthetic ES256 keys. This is
  not the production `jose` pipeline. SQL capability/assignment fixtures are
  minimal booleans, not acceptance of the complete domain policy implementation.
- Hook issuance ordering, immutable source guarantees, managed RLS/permissions,
  deployed provider version, real refresh/device/MFA behavior and aged managed
  sessions remain unproved. Injected time is not managed aged-session evidence.
- `hook-proposal.sql` is executable only in the disposable synthetic fixture;
  its hard-coded Auth role and grants are not a managed installation command.
  A separately reviewed managed body/hash, restrictions, rollback and explicit
  approval are still required. No hook operation is proposed for execution now.
- G1/G2, CORE-05 acceptance and downstream holds remain open. TL and independent
  QA must review this concrete candidate before any D-02/D-03 amendment proposal.
