# CORE-05 inactive PostgreSQL clock increment

10 October 2026. Implements only the first increment in TL's
`CORE05_RUNTIME_BINDING.md` following integration `8469d0f`. Preserves the CORE
branch; no restore/merge of retained candidate `975adda`, no active composition.
Only new `src/auth/sessionClock.mjs`, its focused test and this handoff are added.

## Design decision and local implementation

A transaction-client clock is a smaller secure seam than restoring the old
session authority or rejected provider SQL bridge. Old `975adda` uses an injected
clock defaulting to `Date.now`, captures time before SQL waits, and relies on the
held bridge. The accepted boundary experiment instead establishes the useful
fresh-check/pre-renewal-deadline ordering, but its injected time is not a runtime
database clock. Neither is silently adopted here.

- `createSessionClock({client, source, signal})` requires a checked-out client
  and explicit trusted `{host, port, database}` binding matching its connection
  configuration. Each read also checks the SQL database name, SERIALIZABLE
  isolation, backend and transaction continuity. Use one instance per attempt.
- `read()` obtains integer milliseconds from `pg_catalog.clock_timestamp()` on
  that client, not transaction-start time, a Mac clock or elapsed process time.
  It caches no successful time result. Read again after every wait and at the
  final pre-COMMIT checkpoint; the component does not schedule those boundaries.
- `sessionDeadline()` computes the unchanged minimum of token expiry, original
  start + 43,200,000 ms and prior activity + 1,800,000 ms. Inputs must already be
  normalized, verified and immutably bound; malformed/overflowing inputs fail503.
  Save this deadline before activity renewal; do not recompute from renewed state.
  `assertBefore(deadline)` reads fresh time and denies equality/later with401.
- Unknown/malformed time, binding/connection/transaction changes, read errors,
  backwards observations, cancellation or overlapping reads fail503 with fixed
  safe errors. These failures poison this instance; late replies cannot revive
  it. Equal readings are valid millisecond precision. No state is revoked or
  renewed, and no provider call, SQL retry or COMMIT is performed here.

Limits: connection configuration/database name checks detect wiring mismatches,
not cryptographic project identity or database health. The trusted deployment
binding must independently establish that the application client and the reviewed
original-anchor source use the same PostgreSQL database/clock. Do not infer that
from a generic database name, token claim, or reflected client configuration.
Missing binding rejects; the actual managed deployment binding remains missing.
Continuity checks cover observed reads in one instance only, not rollback before
its first read, cross-request/failover health or an Auth-service clock guarantee.
No skew tolerance, clamping or local-clock fallback is introduced.

The caller still owns bounded pool/SQL waits, monotonic request-duration budgets,
client cancellation/disposal and fresh reads after waits. `signal` prevents an
aborted/late result from being used; it does not itself cancel the underlying SQL
query. No transport budgets or timeout production values are adopted. Deadline
arithmetic/time checks alone authenticate nobody: signature/token-time checks,
future source/activity validation, immutable anchor, environment/subject/session
mapping, tombstones, fences and same-token online authority remain mandatory.

## Exact focused checks

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test --test-concurrency=1 imulab-backend/test/core/sessions/sessionClock.test.mjs
```

**10 passed, 0 failed/skipped; 1462.904959 ms**, Node v24.13.0, real PostgreSQL
17.6, existing pinned pg8.23.0 tools. Tool lock and postgres/pg_ctl/initdb hashes
match TL's retained tooling-restoration evidence; no installation occurred.
Real SQL checks use a runtime client, private Unix sockets/no TCP, unchanged
accepted helper setup, a real observed advisory-lock wait, advancing clock vs
fixed transaction timestamp, and explicit pre-COMMIT reads. A stale retained
deadline denies; retry requires a new instance. `Date.now` throws during these
operations to catch accidental Mac-clock use. Exact equality, malformed input,
backwards time and failure/late-response cases use focused deterministic doubles,
including cancellation between a completed read and its deadline continuation.
Cluster/socket removed; separate helper-directory check empty; zero external
network attempts. Prior 75-test boundary and managed schedules were not rerun.

Source SHA-256: `897c531f31eaedf0434de6434689b123f1826c222c4e87ede662485f944146b5`.
Test SHA-256: `f778ae4f0f14a8e121d852bcc8bd81650e19a2ed31eff96e5414501218cc6489`.

## Remaining CORE-05 gaps and smallest next action

| Classification | Evidence / remaining work |
| --- | --- |
| Implemented, local only | This inactive clock/deadline primitive and ten checks. No startup import or session authority integration. |
| Accepted local evidence, reused | Boundary candidate `0efac8b`, QA `0c98948`, 75 combined passes: ordering, fences/tombstones, retries and injected-clock deadlines; not real transport/deployment proof. |
| Managed verified, scoped and reused | Run7/8 login, exact-token current checks, refresh and local/global logout controls. Run13/QA `79bfbbe` three source values/four samples and observed refresh provenance, exact source/ACL and scoped cleanup. No general clock/lifecycle guarantee. |
| Historical failed procedure | Run13's late complete collection interval remains failed; no repeated password/provider/collection work is needed to reuse its accepted values. |
| Missing adoption / deployment proof | CORE/QA review and explicit TL D-02/D-03 adoption; configured application pool bound to that same approved source database; reviewed inactive-to-runtime hook/issuer/anchor binding. |
| Missing session integration | Same-database time supplied to token-time validation and all age/activity checks; immutable subject/session/environment mapping; tombstones/fences; fresh uncached same-token authority after fences at every protected boundary and every retry. Never invent session_id in the user response. |
| Missing transaction integration | Re-read after provider/SQL/lock waits and immediately before actual COMMIT, retaining the pre-renewal deadline. Existing repository commit authorization precedes receipt/audit INSERTs, so that hook alone is not the final checkpoint. Preserve fully rolled-back retries, accepted-only activity, unknown-COMMIT containment and application logout/audit before outside-SQL provider cleanup. |
| Missing bounded adapter and application proof | Reviewed real pool/Auth/SQL/request budgets and cancellation/late-response handling, exact invalid401 vs uncertainty503 mapping, remaining required source flows and integrated application tests. This component cannot replace any of them. |

**Next smallest app implementation action:** after this delta and binding review,
grant one inactive session-authority adapter increment combining the already
reviewed boundary ordering with this explicitly bound clock. Specify the final
pre-COMMIT interception point first, then reuse the useful retained identity/
tombstone/fence code without restoring its provider bridge or cached authority.
No router/startup or managed activation until separately released. CORE-05,
CORE-06/07 prerequisites and physical-phone sign-in/profile/restart/logout/account
separation remain open. No schemas, privileges, dependencies or shared files
changed; main and production are untouched.
