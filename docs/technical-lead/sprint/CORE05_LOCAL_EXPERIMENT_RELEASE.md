# CORE-05 local experiment release

Completion record: corrected local candidate0efac8b is accepted as test evidence
only after QA0c98948. Combined integration36b3366 passes75/75 and cleanup. This
release is fulfilled. CORE05_BOUNDARY_BINDING_PROPOSAL.md records the next gate;
all withheld runtime, managed and frozen-binding decisions below remain held.

10 October 2026. TL accepts QA review source `cf1f615` for a bounded local
experiment only. CORE's disposition `96c0cba` remains correct: the proposed
replacement is not compliant with current D-02/D-03. Frozen contracts, runtime,
managed grants, hook settings and downstream ticket holds remain unchanged.

## Exact release to CORE

Use a clean specialist branch from current integration, preserving the held
bridge and previous branches. New files may be added only below:

`imulab-backend/test/core/platform-e1/boundary-candidate/`

Deliver an executable synthetic comparison using real disposable PostgreSQL
SERIALIZABLE transactions and a local injected provider double, plus one small
invoker-only SQL token-hook proposal and focused tests. Reuse installed tooling
and existing disposable-cluster helpers. Do not install dependencies or change
shared files. Do not alter the existing managed probe or launcher. No managed
connection, credentials, external network, provider setting, runtime import path,
schema migration, frozen file, integration/main merge or deployment is authorized.

Follow the four minimum evidence groups in
`docs/release/PLATFORM_E1_BOUNDARY_CANDIDATE_REVIEW_2026-10-10.md`:

1. Compare actual SQL-bridge and fresh online boundary outcomes for logout before
   snapshot, after snapshot/before check, and after check. Recheck the same token
   on a forced serialization retry and at protected boundaries.
2. Preserve app fences and revoked/expired state, admission/publication/replay
   ordering and fresh trusted time after waits; no first-use or refresh anchor.
3. Bound transaction/provider waits and cancellations. Deny effects for outages,
   malformed/wrong-subject answers, lost transaction and late responses. Unknown
   commit outcome must not trigger blind replay.
4. Test the invoker hook's exact session/user source, unchanged standard claims,
   stable original time, missing/null/mismatched metadata and denied runtime
   invocation. This emulates provider invocation only, not managed compatibility.

One focused candidate suite is appropriate. Do not rerun unrelated baseline,
managed lifecycle or full QA suites. Do not delegate additional agents. If the
experiment shows a substantive security conflict or needs broader authority,
stop with the concrete counterexample and smallest next action. Return one scoped
commit, exact changed files, commands/results, cleanup evidence and limitations.

## TL tooling restoration, 10 October

The earlier no-install instruction applied to the specialist's experiment, not
a permanent user restriction. The recorded disposable tool directories have
been removed. TL now releases restoration of test tooling only into
`/private/tmp/imulab-boundary-tools-20261010`, with an isolated npm cache and no
repository dependency changes. Pin `pg@8.23.0` and
`@embedded-postgres/darwin-arm64@17.6.0-beta.15` from the public npm registry.
The latter metadata advertises SHA-512
`6qadBAn0/b1iccZISh0ZPaI3FpHlChSrLr0wMlonBUCJyTIJth7l9XZZd2eNlJixnbQU4LMVea+7d/YGFgGg9w==`.
Disable install scripts, audit and funding calls. Inspect the package's relative
symlink hydration script before running that single local step. Record the lock,
resolved package integrity, actual binary version/hashes and a disposable helper
smoke test. Use private Unix sockets with no TCP listener and remove each cluster.
This is routine local test-environment restoration, with no cloud resource,
credentials, managed connection, paid service or runtime dependency change.
All candidate scope, frozen binding and managed approval holds still apply.

## Decisions still withheld

Local passing evidence is not permission to amend D-02/D-03 or ship this design.
TL and independent QA must compare the actual candidate before proposing any
binding change. A managed token hook requires an exact reviewed body/hash,
permissions, synthetic restriction, rollback and specific user approval. No
approval question is due until that operation is concrete and executable.
CORE-05 remains unaccepted; CORE-06/07/08 and FE-02/03 remain held.

This experiment addresses the installation blocker directly; it does not repeat
the successful login test or reopen Supabase versus AWS. No new paid service or
resource is authorized. Task-attributable coding cost remains unknown.
