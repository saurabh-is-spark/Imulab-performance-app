# HTTP absolute-deadline correction

12 October 2026. Small correction to 835b2dd; QA acceptance remains pending.
QA's reproduced late protected200 and old handler pin remain recorded unchanged.
No QA/router/managed/startup/authority/lifecycle files were edited.

The handler now captures a monotonic absolute deadline at entry and checks it
after body processing and immediately before success/error publication. Expiry
cancels work and returns conservative nonretryable503, even when the timer callback
has not run. An existing COMMIT_OUTCOME_UNKNOWN remains distinguishable; late
acknowledged success is not presented as protected success or safe to retry.
The existing async cancellation/grace/admission behavior is preserved.

Four distinct focused leaves have passing evidence across two runs:
- QA-shaped actual HTTP/PostgreSQL success:200ms body +350ms synchronous post-COMMIT
  stall against500ms HTTP budget; commit acknowledged, elapsed565.488834ms,503,
  no protected DTO, retryable:false. Durable receipt confirms the committed write.
- Same boundary with a post-COMMIT error:elapsed558.610917ms,503
  COMMIT_OUTCOME_UNKNOWN, retryable:false, durable write retained.
- Existing asynchronous late-dependency case passes with cancellation, bounded503
  and admission retained until work settles.
- Post-body synchronous stall passes:550ms work against500ms budget,503, no
  session/provider dispatch or session creation.

First targeted run:3 passing leaves, post-body fixture plus parent failed,
2766.837792ms. The fixture's100ms auth budget contradicted its400ms provider budget;
corrected only that case to500/400ms and550ms stall. Its targeted rerun passed2/2
(leaf plus parent),1547.997625ms. No unrelated passing tests were rerun. Both runs
removed disposable PostgreSQL/private HTTP sockets, had zero active SQL transactions
at teardown and zero external network attempts. No managed call or credential entry.

Command prefix: `ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin node --test`.
File: `imulab-backend/test/core/sessions/application-http.test.mjs`.
Run1 option: `--test-skip-pattern='activation,|A/B isolation|strict bearer|deny-all|forged,|pre-renewal|provider uncertainty|database uncertainty|logout commits|client cancellation|slow body|trusted composition'`.
Run2 appends `|post-COMMIT|late dependency` inside that pattern.

New SHA-256 pins (supersede these two hashes only in APPLICATION-HTTP-HANDOFF.md):
- src/handlers/sessionHandlers.mjs:463bae2e88e9c418ab1e21a1ad00c8ce53ec9dba8ab1141adaeeec0b7b4ddaa8
- test/core/sessions/application-http.test.mjs:1bfa6fadc25cf3c31574ecd209ed9ecb201719d0b7162da27c09bcedbdd7b265

git diff --check passes. All other candidate pins, contract and managed holds stay
unchanged. No source/helper approval window or new managed tooling is issued.
