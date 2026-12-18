# Local connection correction — QA/TL handoff

11 October 2026. Local-only implementation of TL's
`CORE05_APPLICATION_CONNECTION_CORRECTION.md` grant. **No managed attempt is
authorized or performed.** Original failure and recovery receipts are unchanged.
The consumed approval remains consumed; the original run is still failed.

## Integration and scope

Normal merge `ccb3056` preserves the existing CORE history and accepted integration
`3a30ecb`. All five reported conflicts retain the exact integration versions.
Before this correction, `git diff --exit-code 3a30ecb HEAD` was empty across the
entire repository, including terminal validation and its policy dependencies.
Integrated receipt whitespace was preserved rather than rewriting evidence.

All correction changes are under `test/core/sessions/application-install/`.
Runtime/provider modules, migrations, installed SQL/package/CA, grants, shared
terminal/ledger utilities, routes and startup are unchanged. No new dependencies,
permissions, provider tests or broad regression run were introduced.

## Connection identity

The restricted socket must still pass actual TLS authorization, pinned CA/host/
port, configured wire-user and database checks. SQL then verifies the exact
restricted current role/database and obtains the physical PID and full backend
start timestamp. That tuple is validated and emitted before label diagnostics.
Neither an owner connection nor a role/database mismatch can supply a cleanup
target. Denial-phase unexpectedly successful connections use these same checks.

Application names are diagnostic only. Output contains one of `NOT_OBSERVED`,
`RUN_LABEL`, `POOLER_LABEL`, `OTHER_LABEL`, never the raw name. A failed diagnostic
retains the already verified tuple. Label changes update its diagnostic rather
than changing its identity. Same PID/start with a conflicting role is rejected;
different start timestamps stay distinct. Telemetry keeps the existing 4096-byte
bound and eight-identity maximum.

Termination still rechecks the exact recorded database, role, PID and microsecond
backend-start in `pg_stat_activity`, excluding the executing owner PID. Only the
application-name predicate is removed. Missing old identities authorize no action;
false termination acknowledgements and remaining role backends fail cleanup.
There is no role-wide termination, PID-only selection, privilege escalation or
fallback to owner execution of restricted work.

The public [Supavisor implementation](https://github.com/supabase/supavisor/blob/main/lib/supavisor/db_handler.ex)
uses a pooler application name. This corroborates a compatibility risk, not the
deployed version or the label at the original failed check.

## Failure and cleanup evidence

Executed reports use `core-application-binding-result-v2`. `primaryFailure` and
`cleanupFailure` independently retain fixed phase/code pairs. Top-level `reason`
still prioritizes `CLEANUP_REQUIRED` without destroying the primary cause. No raw
SQL/driver messages, labels, passwords or verifiers enter the report.

Provisioning-attempt, acknowledged-commit and unknown-commit flags survive later
failure. Completed restricted proof and binding readback are retained even when
cleanup fails; their presence does not change the failed overall status.
Cleanup retains its last phase, commit-sent/acknowledged flags, acknowledged
credential clearing, completed exact-target checks, observed backend count, and
zero/one/two actual credential denials. A failure on the second denial therefore
retains the first. Unknown cleanup COMMIT does not claim credential clearing.
False acknowledgement flags mean unconfirmed, not proof of unchanged role state.
Final pool-close and ledger failures add separate evidence instead of removing
earlier work/cleanup failures.

The accepted owner session-guard/reconnect lifecycle is unchanged. A pooler-held
guard that prevents cleanup remains a fail-closed `CLEANUP_GUARD` failure requiring
reconciliation; this change does not prove frontend close releases that guard.
No provider-cache guarantee follows from local tests or even two future denials.

## Exact retained-state continuation

The sole continuation is explicitly selected by approval schema
`core-application-binding-approval-v2` and the exact `retainedContinuation` object
exported by `binding-policy.mjs` and the local manifest. This is not a prepared
approval. A future separately authorized execution requires a fresh run and request
UUID, current clean source/dependency/Node/configuration pins, fresh expiry and the
existing one-use ledger claim. The original run UUID cannot be reused.

The retained application approval is `b872dc81-b0a9-4bfb-8dda-25a6db144882`, by
`user:2026-10-11:core05-application-connection`, at
`2026-10-11T13:40:28.361907+00:00`. Original run provenance and consumed approval
SHA are pinned, as is the follow-up CSV SHA
`83a5c63ad39004fc4c63364a307ebffcd1ba0e4f8ced8adbb73a03f39fabe94c`.
All subject, issuer, external subject, client, partner and role values remain the
fixed staging mapping; the new run cannot replace the original approver/time.

Inside the existing SERIALIZABLE preflight, continuation additionally requires:

- Exactly the original user data, revision 1, and one matching immutable user-history row.
- Exactly one relevant application approval with every field, including microseconds, matching.
- No existing mapping, principal, identity fence, audit or session for this target;
  no reuse of an already recorded audit request.
- Both roles still NOLOGIN/expired, the accepted least-privilege role checks,
  and no backend for either restricted role.

Revision/history and empty-binding checks are enforced preconditions, not new
claims about what the saved follow-up observation measured. Any mismatch stops
before role changes or child dispatch. Fresh v1 mode still rejects occupied state.
Continuation skips both original-row INSERTs entirely; it never updates/deletes
the user, approval or immutable history. Completed binding cannot be continued
again. There is no automatic retry or reconciliation mutation.

## Exact future managed delta — proposal only

After separate review/authorization: temporarily activate only the two existing
restricted roles with new ephemeral SCRAM credentials and the same 15-minute
expiry; do not recreate the retained user/approval. Run the accepted two clocks,
operator bootstrap against that original approval and a new audit request, plus
the empty-policy denial. The binding adds the previously absent mapping,
principal, identity fence and one bootstrap audit; no application session or
provider/business callback is created. Cleanup disables/expires both roles and
acknowledges password clearing, checks only recorded physical identities, observes
remaining backends, and requires two fresh explicit authentication denials.
Unknown outcomes require reconciliation, never another attempt under that approval.

Managed TLS/routing, backend visibility/termination permission, lock lifecycle
and pooler caching still need review; local privileged termination is not proof
of managed permission. Provider logging remains unverified. Maximum success stays
`PASSED_DB_BOOTSTRAP_ONLY`, with `core05Accepted:false`. No Auth/hook/route/startup
activation, owner-password reset, live credential prompt or deployment follows.

## Focused checks

Final local correction suite: **9 results passed (8 leaves plus parent),
1742.52425 ms**, zero failures/skips. One directly affected existing identity/
denial unit test also passed, **53.820417 ms**. Only these selections ran:

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test imulab-backend/test/core/sessions/application-install/binding-correction.test.mjs
node --test --test-name-pattern='pooler cleanup requires' imulab-backend/test/core/sessions/application-install/binding.test.mjs
```

Coverage includes differing/reset labels; failed label diagnostics after identity;
TLS/wire/current-role/database rejection; PID-start reuse; unattributed backend
preservation; independent failure stages; unknown COMMIT; retained proof/readback;
partial credential denial; exact continuation with real local SCRAM and accepted
bootstrap; microsecond/provenance/state mismatches; and unchanged original rows/
history. Initial local failures caught a UUID/text parameter cast and an expired
test credential; both were corrected before the passing run. Disposable clusters
were removed and the network guard recorded zero external attempts.

The existing PostgreSQL fixture was adapted to the new identity/denial telemetry
shape, not broadly rerun. Accepted runtime/provider/install/PTY evidence is reused.
The only external read was the public vendor source, not a managed project call.
