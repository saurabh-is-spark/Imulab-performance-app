# Local application-binding helper

For the current endpoint, plain wire users and approval schemas, use
`DIRECT-CONNECTION-HANDOFF.md`. Earlier pooler instructions are historical and
cannot authorize direct execution.

Historical implementation handoff. The local correction in
`CONNECTION-CORRECTION-HANDOFF.md` supersedes the application-name ownership check,
failure-report shape and fresh-row-only procedure below. It does not authorize a
managed retry or reuse of the consumed 11 October approval.

11 October 2026. Implements the bounded grant in
`CORE05_APPLICATION_BINDING_GRANT.md`. **Not approved for managed execution.**
Installed-store QA `a0101a2` / integration `6eafebf` / TL `8491458` is reused;
neither managed installation nor its verifier was repeated. Accepted runtime,
migrations, grants, package files, routes and shared approval/descriptor utilities
are unchanged. The sole existing-file change is the fixed `readOwnerPassword()`
variant in `test/core/platform-e1/terminal-input.mjs`; E1's three-field API remains.

## Implemented boundary

- `binding-launch.sh` pins Node before starting it, clears inherited environment
  (including PG/debug/preload settings), disables core dumps and fixes the entrypoint.
- `binding-policy.mjs` rejects dirty source, mismatched HEAD/code/dependency/Node
  pins, expired/extra-field approvals, altered target/configuration/mapping, or an
  unacknowledged provider-logging boundary. Approval is consumed before input;
  source and expiry are checked again after input and in each restricted child.
- `application-binding.mjs` retains the owner password only in its parent. The
  child receives only two generated restricted passwords via the unchanged private
  descriptor utility. Separate bounded, allowlisted backend telemetry contains
  exact role/application/PID/backend-start identities, never credentials.
- `binding-database.mjs` creates 256-bit ASCII role passwords and standard
  SCRAM-SHA-256 verifiers (4096 iterations, independent 128-bit salts). One guarded
  SERIALIZABLE transaction changes only the two existing roles' LOGIN/password/
  15-minute validity and inserts the exact synthetic user/approval. No plaintext
  password appears in SQL. Immutable synthetic history is retained on completion.
- `binding-proof.mjs` uses actual accepted pool binding, SQL clock, operator
  bootstrap and runtime composition. Two clock proofs, one approved bind and an
  empty-policy denial occur; provider transport is explicitly blocked, not mocked
  as successful. No application session, Auth request or business callback runs.

The parent has a 90-second work deadline followed by a separate 30-second cleanup
budget. Pools/acquisition/queries remain bounded. A child error/kill or ambiguous
commit never becomes success and requires durable reconciliation, even if cleanup
succeeds. There is no outer retry. Borrowed owner/restricted socket errors are
handled rather than allowing an unhandled error to skip containment.

## Pooler-safe containment and limits

Client close is **not** interpreted as disappearance of a Supavisor upstream PID.
After disabling both roles and clearing passwords, cleanup may terminate only a
backend whose **previously recorded PID, exact backend-start timestamp, role,
database and run-specific application name all still match**. PID reuse or an
unattributed role backend does not authorize termination. A remaining unattributed
backend yields `CLEANUP_REQUIRED`, not a claim that our frontend is still connected.
No signal-role membership or extra permission is granted to make cleanup pass.

A fresh restricted child then makes one connection attempt per former credential.
Only explicit authentication-denial SQLSTATE `28P01`/`28000` counts as denial;
network errors, timeouts or a successful cached connection require reconciliation.
Any unexpected accepted backend is recorded, its client closed, and the result
remains failed. It is not silently adopted or treated as a cleanup retry.

These are **proposed future managed checks**, not proven Supavisor compatibility.
The test pool is local PostgreSQL; provider routing, physical-backend visibility,
termination permission and cache behavior still require the exact bounded managed
run. Two observed denial attempts cannot establish an indefinite cache guarantee.
`credentialsDisabled` describes the database role state; success additionally
requires `credentialConnectionsDenied:2`. Password clearing is an acknowledged
command, not a read of protected password catalogs in the managed helper.

Provider-side statement/error logging remains **unverified**. Verifiers reach the
database and may reach provider logs. Local argv/environment/output/receipts contain
neither passwords nor verifiers. Do not claim provider-log exclusion or perfect
erasure of immutable JavaScript strings. No new logging setting is changed.

On `CLEANUP_REQUIRED`, use the recorded project/run/backend identities to authorize
owner recovery: ensure the two named roles are NOLOGIN/PASSWORD NULL, reconcile
only exact recorded backend identities and any unattributed pooler state, and
reconcile the immutable approval/request before another write. Do not blindly
rerun the helper, broaden PID selection, reset the owner password or delete history.
The cleanup implementation itself is included in the source pin.

## Future approval and operator action

No executable managed approval or private input was produced. QA/TL must approve
this source, temporary credential/data delta, exact-PID containment and the two
post-cleanup denial attempts before the operator proceeds.

1. From a clean, committed checkout, invoke `binding-launch.sh` with the absolute
   reviewed Node executable, its SHA-256 and `--manifest`. This is local-only and
   prints source/configuration pins, not an execution approval.
2. TL prepares one non-secret JSON approval matching `validateApproval()` exactly:
   schema `core-application-binding-approval-v1`, scope
   `TEMPORARY_STAGING_DB_BOOTSTRAP_ONLY`, fresh run/approval/request UUIDs, issue and
   expiry milliseconds (at most 15 minutes), exact manifest source/configuration,
   fixed client mapping, real `approvedBy` reference and all four acknowledgements.
   At least 120 seconds must remain at each validation. Preserve manifest object
   field order for the fixed configuration comparisons. Hash the exact JSON bytes.
3. Fill the actual publishable key already held by TL; **do not ask the user for it
   again**. Use the included public CA, copied byte-for-byte from TL's retained
   artifact, SHA-256
   `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`.
   This task did not fetch it and it is not successful TLS evidence.
4. Only after approval, start a **dedicated terminal using `exec /bin/sh`**, the
   absolute `binding-launch.sh` path, reviewed Node path/hash, and
   `--approval-bundle /absolute/non-secret-approval.json --approval-sha256 HASH`.
   The only user entry is the existing owner database password once, hidden.
   No Auth passwords, browser timing exercise or repeated key/password entry.
5. Retain the allowlisted JSON output and its exact newline-inclusive SHA-256.
   It binds approval/configuration/mapping/source hashes and the separate
   `.imulab-application-binding-ledger` outcome. The unchanged ledger utility's
   generic inventory wording is not a new permission to repeat provider inventory.

`PASSED_DB_BOOTSTRAP_ONLY` is the maximum result; `core05Accepted` stays false.
The public CA and publishable key are configured, not fetched by the helper.
Fresh Auth/session/hook evidence, business policy/routes/startup and phone behavior
remain separate gates. Run7/8/13 evidence and run13's failed historical timing
procedure are unchanged.

## Focused local evidence

**20 results passed (19 leaves plus parent), 2691.425333 ms**, no skips/failures.
Only `binding.test.mjs` and `binding-postgres.test.mjs` ran. They cover approval/
TLS structure, real private-descriptor rejection, hidden owner and unchanged E1
input on real PTYs, late acquisition/socket failure, one-shot ledger, real local
SCRAM success/denial, atomic rollback, owner/bootstrap unknown commits, exact
durable bind, empty-policy denial, cleanup failure, and recorded-versus-unattributed
backend containment. The termination-only fixture temporarily uses a privileged
local owner; that does **not** prove managed termination permission.

Initial local fixtures needed owner setup and retained-history isolation fixes;
no accepted source changed. Disposable clusters were removed and guarded tests
recorded zero external network attempts. No managed call, live credential access,
real private prompt, CA fetch, role activation, Auth request or deployment occurred.
The production-routed positive child path remains for the later managed approval;
local positive orchestration injects disposable pools, not fake managed TLS success.

```sh
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test imulab-backend/test/core/sessions/application-install/binding.test.mjs imulab-backend/test/core/sessions/application-install/binding-postgres.test.mjs
```
