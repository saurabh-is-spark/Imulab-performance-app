# Inactive session lifecycle candidate

10 October 2026. Scoped continuation under TL grant `954a44a`, based on accepted
authority `e802cb0c98de57ad7d43674034faef45f2c267e0`. Independent QA is pending.
This is not active application composition, whole CORE-05 or deployment acceptance.

## Changed paths

- `imulab-backend/src/auth/sessionAuthority.mjs`
- `imulab-backend/src/auth/sessionAuthorityPrivate.mjs`
- `imulab-backend/src/auth/sessionLifecycle.mjs`
- `imulab-backend/test/core/sessions/authority-fixture.mjs`
- `imulab-backend/test/core/sessions/lifecycle-fixture.sql`
- `imulab-backend/test/core/sessions/sessionAuthority.test.mjs`
- `imulab-backend/test/core/sessions/sessionLifecycle.test.mjs`
- `imulab-backend/test/core/sessions/LIFECYCLE_HANDOFF.md`

## Behavior and boundaries

- One private request helper retains the accepted connection/time budgets, source
  binding, verification, same-token provider checking, cancellation, token privacy
  and safe error/COMMIT classification. The repository and clock are unchanged.
- `createSessionLifecycle(configuration).activate(request)` requires verified
  claims, fresh same-token online authority and an existing enabled SQL binding.
  Creation and initial activity use the immutable original anchor. Activation or
  refresh of an existing row does not renew activity. No principal is provisioned.
- SERIALIZABLE transitions lock the same identity fence used by business requests,
  then the environment/issuer/session row with `FOR UPDATE`. The identity fence
  serializes absent-row creation; the session key and immutable retained row guard
  recreation. Terminal writes increment the identity revision and append audit.
- Exact application absolute/idle expiry, disabled principals and known provider
  invalidity persist terminal state. After business denial, settlement occurs only
  after rollback, in a separate fenced transaction with a fresh SQL clock/state
  read. It uses request-private facts already verified earlier, never unverified
  JWT decoding, and cannot commit denied business writes or activity renewal.
- Access-token expiry alone denies that request; it does not permanently revoke
  an otherwise live refreshable application session. An initially expired JWT
  supplies no verified identity for settlement. Absolute/idle expiry still wins
  with a current refreshed token. Unknown provider status is not revocation proof.
- `logout(request)` verifies the token and local immutable binding, commits local
  revoke/fence/audit, releases SQL, then calls injected `provider.signOut` once.
  `{status: "succeeded"}` records successful cleanup; other responses, exceptions
  and bounded timeouts record failure when the remaining request budget permits.
  Local logout does not depend on a successful online provider check.
- Repeated logout of a terminal row returns `cleanup: "not_attempted"`; it never
  blindly repeats a network effect. Missing/uncertain cleanup receipts do not
  restore access. If receipt persistence cannot complete, a safe error is returned;
  no automatic cleanup-reconciliation worker is supplied by this increment.
- Confirmed fully rolled-back 40001/40P01 transitions retry at most three attempts
  with bounded jitter. Uncertain activation, revoke or cleanup-receipt COMMIT is
  contained as `COMMIT_OUTCOME_UNKNOWN`, never known success or a blind retry.
- Activation is explicit and remains unwired; the authority adapter still requires
  an active session. Its mandatory final checkpoint, including the retained old
  deadline check after provisional activity UPDATE, is preserved.

## Reused completed execution

The latest completed run, before the spending pause, passed **64 results: 62 leaves
plus two parents**, zero failures/skips/cancellations, **7,221.019417 ms**. There are
31 authority/refactor leaves and 31 lifecycle leaves. No tests were rerun during
finalization; all tested file hashes below were rechecked unchanged. Whitespace
validation uses `git diff --check`.

Command, run from the repository root with the already pinned local tools:

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin node --test --test-concurrency=1 imulab-backend/test/core/sessions/sessionLifecycle.test.mjs imulab-backend/test/core/sessions/sessionAuthority.test.mjs
```

Real disposable PostgreSQL 17.6 / pg 8.23.0; synthetic ES256 signing/verifying and
provider doubles. Evidence includes concurrent activation, exact idle/absolute
equality (controlled clock observations), actual SQL-delay expiry, refresh/restart
tombstone persistence, subject/environment isolation, actual provisional business
UPDATE rollback, atomic audit/fence failure, both business/logout fence orderings,
bounded cleanup timeout, retry exhaustion and lost actual COMMIT acknowledgements.
Each leaf checks for remaining transactions. Both suite teardowns passed cluster/
socket removal and zero external network attempts. Cleanup was complete before
the pause; there are no test processes to resume.

Earlier runs are not replacement baselines: the initial 32-result refactor run
had one leaf plus parent failure from an old zero-COMMIT assertion, now requiring
the independent terminal commit; the expanded 58-result run passed. The first
64-result expansion had one leaf plus parent failure because its PostgreSQL
revision assertion expected a string instead of the actual number. Correcting
that assertion produced the final 64-pass result above. No new runtime change was
needed for that last correction. Execution output is retained in chat tool results;
this candidate does not include a separate raw test log.

## Tested SHA-256

| Path under `imulab-backend/` | SHA-256 |
| --- | --- |
| `src/auth/sessionAuthority.mjs` | `56094e5f918dab01c17cc8488eaf68ffe07befddfb641d71bc12f08a1d214cf7` |
| `src/auth/sessionAuthorityPrivate.mjs` | `0f40e720fd9880abf0b3b5da2a5eae5ddaf66000b8b07a4ff02cac16f10ae8f5` |
| `src/auth/sessionLifecycle.mjs` | `79e1549412988fb31692d510f2bc5e563664eff52cef07989bde77715cf89441` |
| `test/core/sessions/authority-fixture.mjs` | `40e255f3c6be81e683c3fc57c352df19049de507c1e02a8088b5ee5c9dd20ccc` |
| `test/core/sessions/lifecycle-fixture.sql` | `3d2e023b729999fbafc00fcb1a2b9f6e5b6ffa7262ce9e77785e802605cf2953` |
| `test/core/sessions/sessionAuthority.test.mjs` | `e648741ce4853be5b812190b15859bed4605ff6904ce997385fd4b7f11bfd2b5` |
| `test/core/sessions/sessionLifecycle.test.mjs` | `c36818aeb51026a841059de4303f182a129fe4639b4db14223f9d956f965c868` |

Unchanged clock: `897c531f31eaedf0434de6434689b123f1826c222c4e87ede662485f944146b5`.
Unchanged repository: `5a08e61e2364f9e327ef55711c9e5ce2296fe6c80281c095cbf9bd622209b95c`.
Unchanged base authority SQL fixture: `2bb920cb2b4d4e4ba30ff1d01f31af68844005d245e7980c963b94c31aaa6e3c`.

## Remaining application gates

No unresolved failure in this focused execution; independent QA must review the
candidate. The local fixture is not a registered migration, approved bootstrap
mechanism or complete production privilege proof. Runtime schema/least-privilege
integration, operator bootstrap/import, real fixed-origin uncached provider/JWKS
and cleanup bindings, original-anchor database/issuer/hook binding, approved wait
budgets, operation/resource/AAL/replay policy, DTO/error mapping and explicitly
released application routes remain gates. Cleanup uncertainty needs an approved
reconciliation policy before adding retries. No migration/provider bridge, package,
route/startup, managed configuration, credential, resource or production change is
included. Earlier clock/provider evidence is reused without rerun or enlarged scope.
