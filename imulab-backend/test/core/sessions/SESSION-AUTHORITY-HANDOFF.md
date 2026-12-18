# Inactive session-authority adapter and final COMMIT checkpoint

10 October 2026. Implements TL's `c712162` scoped grant in
`CORE05_RUNTIME_BINDING.md` and the two subsequent iat/replay corrections.
Preserves this CORE branch; no bridge restoration or integration merge.
Accepted clock `7bcd84d` is byte-unchanged. **Inactive/local evidence only.**

## Change and ordering

- New `src/auth/sessionAuthority.mjs` requires an explicit pool/source binding,
  signature verifier, read-only same-token provider adapter, resource policy and
  pool/Auth/SQL/request budgets. None has a guessed production default.
- `repository.mjs` gains only optional `beforeCommit(client, context)` validation
  and invocation **after receipt/audit INSERTs, before marking committing or
  dispatching COMMIT**. It must return true. Existing callers without it retain
  their behavior; the session-authority composition always supplies it.
- Each repository attempt repeats private token verification and initial online
  authority using a short, rolled-back preparation transaction for fresh database
  time and subject mapping. Its business transaction uses a new clock instance
  on its single checked-out client, SERIALIZABLE and deterministic identity/
  application fences. No raw credential is put in the cloned repository context.
- Every protected boundary, including the final callback and authorized replay,
  re-verifies that same token, reads current mapping/principal/session/fence/
  capabilities/assignments, performs fresh online authority and resource policy,
  and re-reads database time after waits. The provider reply supplies only a
  current subject result: **no fictional response session_id**. The signed token
  supplies the immutable session/anchor binding. This is not atomic revocation
  through PostgreSQL COMMIT or a distributed transaction.
- Token expiry, original +12h and prior activity +30m deadlines retain exact
  equality denial. Future `iat` retains the existing inclusive 30,000ms allowance,
  using safe integer checks without extending expiry. Original creation has no
  added tolerance. Future stored activity fails503. The minimum pre-renewal
  deadline is retained for the entire transaction attempt.
- Only the final callback updates activity; it then performs a fresh time check
  against that retained deadline before returning. A denial/rollback cannot
  persist the receipt, audit or activity. Known pre-dispatch denial/unavailability
  remains known; actually dispatched uncertain COMMIT remains unknown and is
  not retried. Existing confirmed 40001/40P01 rollback/retry logic is retained.
- Replay performs fresh authority/resource policy before returning the existing
  receipt, without repeating work, writing effects, COMMIT or renewing activity.
  The required policy must authorize all resources represented by that result;
  a blanket replay allow is not supplied by this component.

The policy actor includes required `subjectId`, `sessionId`, `role`,
`capabilities`, `authenticatedAt`, `expiresAt` and applicable client/partner IDs.
It also exposes internal assurance/assignment data for resource policy. This is
an immutable request-local policy shape, not a route DTO or new shared contract.
The real resource policy still owns privileged/AAL2 restrictions. Tokens stay
inside private verification/provider closures; operation/result guards reject
accidental complete-token inclusion. Errors expose fixed known codes, not
provider bodies, credentials or arbitrary policy messages.

## Bounded waits and demonstrated correction

Monotonic process time bounds total request duration, not session age. Explicit
pool/Auth/SQL budgets, per-call Auth abort signals, client disposal, server-side
statement/lock timeouts and transaction/idle limits bound waits. Late pool
clients are discarded; late provider replies cannot recover authorization.
Repository timeout statements are capped by the supplied adapter budgets;
transaction/idle time includes Auth waits, rather than silently using the shorter
SQL statement budget. The composition assumes trusted policy/verifier code and
the standard pg client; it is not an arbitrary-SQL or hostile-plugin sandbox.

One added test initially found active backend work after a client-side SQL
timeout/disposal: closing the socket alone did not immediately interrupt
`pg_sleep`. The adapter now sets/caps PostgreSQL's own statement/lock timeouts,
as well as the existing request transaction bound. The same SQL-timeout case now
passes with no retained transaction. This is a demonstrated local correction,
not managed transport tuning.

## Focused execution

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test --test-concurrency=1 imulab-backend/test/core/sessions/sessionAuthority.test.mjs
```

Final: **32 passed, 0 failed/skipped; 5203.083208 ms** (31 leaf cases and their
parent), Node v24.13.0, existing pinned PostgreSQL17.6/pg8.23.0 tools. The initial
27-result run passed; the expanded SQL-timeout run had one failing leaf plus its
parent, followed by 31 passes after the fix and this final 32-result run.
No old baseline/provider/clock suites were rerun. Every leaf checks absence of
remaining SQL transactions; cluster/socket teardown succeeds and the unchanged
local network guard records zero external attempts.

New-risk coverage includes expiry during receipt/audit writes and activity
UPDATE; final known401/503 vs actual lost COMMIT acknowledgement; actual PostgreSQL
40001 before and inside the final callback; cancellation, late allow/pool results,
Auth vs SQL budgets and backend cancellation; immutable source/mapping/tombstone/
fence/policy negatives; private token custody; legacy repository compatibility;
iat equal/+1 boundary and required actor fields; positive replay and revoked,
expired or unauthorized replay without renewal. Provider calls are deterministic
doubles; JWT signatures use the existing synthetic ES256 fixture. Exact iat and
expired-replay tests deliberately control returned clock observations; these are
not claims about managed time. SQL timeout/expiry/COMMIT cases use real SQL/time.

| File | Tested SHA-256 |
| --- | --- |
| `src/auth/sessionAuthority.mjs` | `3a4970fb22ebd27cb20e402f42ec4ea9c95257f2ff77485960d94eadee6d5a88` |
| `src/persistence/repository.mjs` | `5a08e61e2364f9e327ef55711c9e5ce2296fe6c80281c095cbf9bd622209b95c` |
| `test/core/sessions/authority-fixture.sql` | `2bb920cb2b4d4e4ba30ff1d01f31af68844005d245e7980c963b94c31aaa6e3c` |
| `test/core/sessions/authority-fixture.mjs` | `108eb26096344dd46aa5839807b41986af598eac4cd89d4398e2dc04557e15dc` |
| `test/core/sessions/sessionAuthority.test.mjs` | `9b8087bedc7672bcb9816e6ba4a548394a915933173331103cc6493f5cbfd46c` |

## Exact remaining gates

1. **Independent QA/TL acceptance:** this adapter/callback delta and inactive
   binding; no whole CORE-05 or active runtime acceptance is asserted.
2. **Real source and transport binding:** reviewed production verifier/JWKS,
   fixed-origin uncached exact-token provider implementation, application pool
   demonstrably using the anchor's database, configured issuer/exact reviewed
   hook evidence, and actual production budgets. A correctly shaped configuration
   hash or connection name is not proof of deployed source identity.
3. **Lifecycle/schema integration:** this increment accepts only already-present
   application principals and bound active sessions; missing/tombstoned sessions
   deny and are never recreated. It does not bootstrap/activate sessions, create
   durable expired/revoked tombstones on a failed business request, or implement
   application logout/fence/audit-before-provider-cleanup. Those useful retained
   paths still need separately scoped integration/review, without the old bridge.
   The disposable fixture seeds representative existing state and preserves
   immutable/tombstone constraints; it is not a migration or full privilege proof.
4. **Application policy and wiring:** reviewed per-operation/AAL/resource policy,
   stored-result resource scope and DTO/error mapping, schema/least-privilege
   adoption, then separately released composition/routes and application tests.
   No existing migration, clock, startup/router, shared provider/package, managed
   schema/privilege, credential or deployment change is included here.
5. **Evidence classification:** accepted run7/8/13 facts and prior 75 local
   boundary checks are reused, not repeated or expanded. Run13's historical
   timing procedure remains failed. Broader source flows, managed application
   execution, CORE-06/07 and later physical-phone evidence remain separate gates.

Next smallest implementation action after review: a scoped inactive lifecycle
binding for the existing identity/session schema (activation and durable terminal
transitions), retaining this adapter's mandatory final checkpoint and same-token
checks. No further login/source collection loop or new managed call is proposed.
