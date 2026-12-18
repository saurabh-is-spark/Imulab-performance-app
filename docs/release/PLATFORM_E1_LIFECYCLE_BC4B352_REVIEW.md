# QA: inactive session lifecycle

10 October 2026. **ACCEPTED for inactive integration. No concrete blocking finding in the submitted delta.** Candidate `bc4b35209f514c4f2da0dedd928677fbff17d003`, parent `e802cb0c98de57ad7d43674034faef45f2c267e0` (QA `41a3ba3`); TL grant `954a44a924a774d924ee9af36ed819364b5e94a7`. No whole CORE-05, active runtime, deployment or phone acceptance follows.

## Scope, integrity and refactor

All eight changed files match immutable Git and the CORE worktree; all seven declared tested hashes match. The new lifecycle/private-helper files, narrow authority refactor and local tests/fixtures fit the grant. Clock, repository, errors, PostgreSQL helper, network guard and base authority SQL fixture are byte-unchanged. No registered migration, provider-owned object, dependency, route or startup change is included.

- Lifecycle SHA-256: `79e1549412988fb31692d510f2bc5e563664eff52cef07989bde77715cf89441`.
- Shared private helper SHA-256: `0f40e720fd9880abf0b3b5da2a5eae5ddaf66000b8b07a4ff02cac16f10ae8f5`.
- Refactored authority SHA-256: `56094e5f918dab01c17cc8488eaf68ffe07befddfb641d71bc12f08a1d214cf7`.
- Lifecycle test SHA-256: `c36818aeb51026a841059de4303f182a129fe4639b4db14223f9d956f965c868`.
- Handoff SHA-256: `625f7628400fc3dcca6f9cf9c0b06019d43f1285388348fd96b865d7d8da5026`.

Independent whitespace-normalized comparison confirms unchanged bounded wait/pool/time/credential logic, mapping/preparation, business authorization and mandatory final callback. The helper adds request-private verified claims/provider-invalid facts, settlement eligibility and outside-SQL cleanup; it does not introduce a second verifier or raw-token repository context. Existing server timeout caps, cancellation/late-answer denial and actual versus pre-dispatch COMMIT tracking remain in the shared path.

## Material assessment

1. **Activation:** `imulab-backend/src/auth/sessionLifecycle.mjs:92` requires verified claims, fresh same-token authority and an existing principal/mapping/fence. Identity-fence locking serializes absent-row creation; the session row is selected by environment/issuer/session under `FOR UPDATE` and checked against subject/original anchor. New creation and initial activity use the same original milliseconds. Existing activation/refresh does not renew activity; terminal rows are not recreated. Time and online authority are checked again after activation SQL/audit waits. Delayed first use commits an expired tombstone rather than a new lifetime.
2. **Durable terminal state:** `imulab-backend/src/auth/sessionLifecycle.mjs:77` distinguishes application age, disabled authority and known provider invalidity from uncertainty or access-token expiry alone. Settlement uses previously verified request-private identity only, reacquires the fence and re-reads current SQL state/time in a separate transaction after denied business work rolls back. It cannot preserve that work's receipt/audit/provisional activity. Revocation, identity-fence revision and terminal audit commit atomically; failures do not report successful persistence. An initially expired/unverified JWT supplies no identity for settlement, and a refresh cannot remove retained terminal state.
3. **Logout and cleanup:** `imulab-backend/src/auth/sessionLifecycle.mjs:135` commits local revoke/fence/audit and releases SQL before its one provider-cleanup attempt. Local revocation does not depend on an online allow. Cleanup failure/timeout cannot restore access; receipt persistence is separate. A failed cleanup receipt is not proof that a timed-out remote effect never happened. Already-terminal logout does not blindly resend cleanup, and an unrecorded/uncertain receipt is not silently repaired. Automatic cleanup reconciliation remains deliberately absent.
4. **Fences, retries and uncertainty:** lifecycle transitions retain SERIALIZABLE, the same identity fence as business work and subject/session isolation. Only confirmed fully rolled-back 40001/40P01 failures retry, at most three attempts with bounded jitter and fresh activation verification. Actually sent uncertain activation/revoke/receipt COMMIT is not retried or reported as known success; uncertain logout commit prevents provider cleanup. The unchanged business final callback remains after receipt/audit SQL and retains its old deadline after activity UPDATE. The extra terminal commit on denial is intentionally separate from a successful business commit.

## Reused execution

Reused the handoff's completed **64 passing results: 62 leaves plus two parents**, zero failures/skips/cancellations, 7,221.019417 ms. This comprises 31 authority/refactor and 31 lifecycle leaves on disposable PostgreSQL17.6/pg8.23.0, with synthetic ES256 credentials and provider doubles. It is owner execution evidence, not a QA rerun; the candidate records output provenance in chat rather than a separate raw log.

The source assertions cover concurrent activation, controlled exact idle/absolute equality, real SQL-delay expiry, refresh/restart tombstone persistence, isolation, actual provisional business UPDATE rollback, terminal audit/fence atomicity, both business/logout fence orderings, cleanup timeout, retry exhaustion and lost COMMIT acknowledgements. Both teardowns assert cluster/socket removal and zero external network attempts; each leaf checks remaining transactions. Historical zero-COMMIT and revision-type assertion failures remain identified in the handoff, not erased by the final result. Updated authority assertions retain zero denied-business receipts/audits and unchanged activity while separately checking the expected terminal reason/commit.

No unresolved concrete source risk justified another focused execution. QA ran zero tests/provider calls and did not repeat clock/provider/75-case boundary evidence, access credentials, create agents/resources or edit runtime code. Canonical QA counts and earlier evidence scopes remain unchanged.

## Disposition and next owner

**TL may integrate this exact inactive candidate.** Remaining release gates are not blockers to this scoped acceptance: registered lifecycle schema/least privilege and approved bootstrap/import; real fixed-origin provider/JWKS/cleanup and database/issuer/hook bindings; production budgets and cleanup-uncertainty reconciliation policy; operation/resource/AAL/replay policy and DTO/error mapping; and separately reviewed application composition/routes and device evidence. The local fixture does not satisfy those gates. No managed action, provider bridge restoration, automatic cleanup retry or whole CORE-05/phone sign-off is authorized by this review.
