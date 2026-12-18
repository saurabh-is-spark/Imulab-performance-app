# QA: own-session application HTTP candidate

## Final disposition: accepted for local HTTP composition only

12 October 2026. **ACCEPTED, narrowly**, for corrected CORE `e9fc54ce5720151ab294b5ab5d8267146b8348c4`, directly atop the rejected `835b2dd6ae20a498a8e5dc71967bb948bf5331b3`. QA reviewed the complete three-file delta and clean candidate HEAD. The original NEEDS FIX report and failing regression are preserved in QA commit `e9cc483106d5629f37e10fa6828e591ffac869c9` and the historical sections below. This closes the one reproduced blocker; it does not accept managed execution, production startup, whole CORE-05, profile/API or phone gates.

The handler now captures an absolute monotonic deadline at route entry, checks it after body processing and immediately before success, and checks elapsed time when publishing errors. Expiry cancels work and returns no protected DTO with conservative nonretryable503, independently of whether the timer callback has run. A runtime `COMMIT_OUTCOME_UNKNOWN` remains distinguishable. Response/disconnect guards, timer/grace behavior and admission held until route work settles remain intact. No other concrete blocker was found in this narrow delta; authority, lifecycle, persistence and provider implementation are unchanged.

QA changed **only the expected handler SHA-256** in its independent regression; request timing, actual factory/provider/PostgreSQL path and every assertion remain unchanged. The same command recorded below ran once with approved local execution: **1 passed / 0 failed, no skips/cancellations, 1724.150041ms**. The acknowledged COMMIT case took **570.163208ms** against a500ms HTTP budget, with a350.029458ms synchronous post-COMMIT stall; result **503, no user DTO, retryable:false**. Teardown verified zero active SQL transactions, deleted disposable PostgreSQL/private HTTP sockets, and observed zero external network attempts. No broad suite or managed call was run.

Reviewed and reused CORE's four distinct targeted passing cases from `APPLICATION-HTTP-DEADLINE-FIX.md`: acknowledged late COMMIT, late post-COMMIT uncertainty, pre-dispatch body stall, and existing asynchronous cancellation/admission. Its first run passed three leaves while the post-body fixture and parent failed because authMs100 contradicted providerMs400 (2766.837792ms); the fixture-only budget correction's selected rerun passed leaf plus parent2/2 (1547.997625ms). This is accumulated focused evidence, not a fresh whole-suite pass. QA's independent late-COMMIT run above is the only QA rerun.

Final SHA-256 pins relative to `imulab-backend/` (other original candidate pins below are unchanged):

| File | SHA-256 |
| --- | --- |
| `src/handlers/sessionHandlers.mjs` | `463bae2e88e9c418ab1e21a1ad00c8ce53ec9dba8ab1141adaeeec0b7b4ddaa8` |
| `test/core/sessions/application-http.test.mjs` | `1bfa6fadc25cf3c31574ecd209ed9ecb201719d0b7162da27c09bcedbdd7b265` |
| `test/core/sessions/APPLICATION-HTTP-DEADLINE-FIX.md` | `f2ae72543e5ebda5ea66a064f289f83cdc052b6e4cb8775de0bff4c051d96e02` |

Final QA regression SHA-256: `bb56e4a2bb1d4477c735cb08a6a7ec4efd1efca550810280012cc5d53fbda108`. Candidate delta and QA patch whitespace checks pass. QA changes only its report and test, without merging or editing CORE runtime files. **Leave `application-router.patch` unapplied**: direct handler composition already works without importing legacy routing. The managed proposal's separate immutable package, complete dispatch accounting and cleanup/expiry evidence requirements below remain unresolved release holds, not authorization to build or execute a helper.

## Historical initial disposition and red evidence

12 October 2026. **NEEDS FIX — one independently reproduced HTTP deadline blocker.** Reviewed CORE `835b2dd6ae20a498a8e5dc71967bb948bf5331b3` under grant `e77f3a0075af592f037470b9aa7b7af706b64242`, baseline `f1ecfe5`. Accepted provider/direct/component evidence is reused. No managed service, private input, implementation change, new agent or broad test rerun occurred. QA history is preserved without merging or modifying CORE's checkout.

## Required correction

**[P2] Enforce elapsed request time before returning a protected success.** In `src/handlers/sessionHandlers.mjs:47` and `:78-82`, deadline detection depends solely on the timer setting `controller.signal.aborted`. If the event loop is delayed across the HTTP deadline, a resolved operation can resume in microtasks, pass that still-false flag, return 200 with the protected DTO and clear the overdue timer. Accepted authority's own monotonic deadline does not cover this outer boundary: it starts after HTTP body processing, and activation and projection also have separate runtime executions.

One targeted QA check used the **actual application factory, provider adapter and disposable PostgreSQL**, not a fake session implementation. With requestMs 500, an allowed 200ms streamed-body delay and a 350ms synchronous stall after the real SQL COMMIT, the response arrived after **558.661375ms** as **HTTP 200 with a user DTO**. COMMIT was acknowledged; zero external network attempts occurred. This reproduces the missing elapsed-time check independently of the already-passing asynchronous late-dependency case.

CORE should record an absolute monotonic HTTP deadline at route entry, check it before dispatch and immediately before success, abort on expiry, and suppress any late protected body even if the timer callback has not run. Once work may have committed, return safe nonretryable uncertainty rather than claiming rollback or routing the deadline through the generic retryable authentication-error mapping. Preserve more precise accepted-runtime errors, final-response/disconnect guards and admission held until work settles. No lifecycle, persistence or provider semantic change is needed.

QA regression: `tests/security/platform-e1/review-835b2dd.test.mjs`, SHA-256 `2c8564fc8d9fc60535fdf449a926158b7f480daa9a3ae5fd40f88205e1692e5b`. It pins the reviewed handler bytes and expects 503/no protected DTO/nonretryable after elapsed deadline; its current red result is retained as evidence. Review/update that source pin when assessing a corrected candidate, rather than running it against unreviewed bytes.

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE05_APPLICATION_HTTP_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app \
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test tests/security/platform-e1/review-835b2dd.test.mjs
```

First invocation failed before exercising application behavior because sandboxed initdb could not allocate shared memory; its temporary directory was removed. The same single check with approved local execution then ran: **0 passed / 1 failed, 1792.052833ms**, expected503/actual200. Teardown verified zero active SQL transactions, removed disposable PostgreSQL/private HTTP sockets and observed zero external attempts. No passed CORE group was rerun.

## Other reviewed boundaries

The factory directly composes only own-session handlers; it does not import the legacy router, start a listener on import or enable production startup. Literal route/method handling, duplicate/conflicting bearer-source rejection, no query/body credentials, 1024-byte/1000ms body bounds, safe error allowlisting, request IDs, no-store and existing admission/CORS handling are narrow. Own-user policy and fieldwise DTO avoid stored role/capability/contact spreads; fresh server-generated operation keys avoid client-key receipt replay. The frozen actor comes from accepted authorization and is cleared for each transaction attempt; final authority, pre-renewal expiry and durable lifecycle ordering remain unchanged. These observations do not waive the reproduced final-response defect.

**Do not apply `application-router.patch`.** It only reexports the same two handlers from the legacy router; `src/application.mjs` already imports them directly. It adds no required wiring, and importing that trusted alias through the legacy module would unnecessarily load the legacy dependency graph. TL can integrate the corrected factory without this shared-router edit. Keep demo/legacy dispatch separate; no fallthrough or broad activation is justified. The handoff's instruction to apply the patch is unnecessary.

`APPLICATION-MANAGED-PROPOSAL.md` is **not an approval or executable package**. Its one-identity/private-socket/runtime-only intent, operator NOLOGIN, retained binding/history, hook restoration, no ambiguous logout replay, explicit cleanup and downstream gates are appropriately narrow. Concrete pre-release gaps remain:

- Replace the rejected candidate/DTO/helper pins with a separately accepted integrated version and separately reviewed immutable execution/approval package. No current command authorizes Auth, hook changes or application-session writes.
- The stated 18 current-user/22 total normal provider calls are a proposed schedule, not measured managed evidence. Before release, account for the step-2 signed-token verification, preflight, hook-management and failure-cleanup calls in explicit budgets; show how the 24-dispatch ceiling is enforced without bypassing the managed factory's rejection of injected transport. Two spare calls cannot be assumed until that complete accounting exists.
- Define positive evidence for original-anchor verification, pre-renewal expiry, hook disablement and zero active provider sessions, and distinguish unknown activation/logout from confirmed absence before choosing cleanup. The five HTTP requests alone do not prove all those facts. No helper preparation or managed check was performed here.

## Reused owner evidence

Reviewed actual tests/fixtures and reused **14 distinct passing leaf groups across targeted runs**, not a claimed final full-suite pass: initial revision-fixture failure0/15 (1578.738208ms); credential-key constraint failure0/15 (1224.78ms); then11 passing leaves with3 failed groups plus parent (3689.451625ms); strict-bearer correction passed while two expiry groups/parent failed (1080.370708ms); final expiry selection passed2 leaves plus parent3/3 (1095.03025ms). CORE reports final application-code bytes were already present for the11-pass run; later changes were fixture-only. No schema, trigger, RLS or network safeguard was weakened.

Those groups cover activation/read/reconstruction/refresh, A/B isolation, trusted projection and replay resistance, strict input, concealed unsupported routes, CORS/admission, invalid/revoked credentials, idle/absolute limits, provider/storage uncertainty, late provider denial, unknown COMMIT, local logout before cleanup, cancellation/rollback, malformed/slow HTTP, startup/source guards and asynchronous late-response handling. They remain useful evidence but do not cover the synchronous timer-starvation case above. Whole CORE-05/API/profile/phone and managed acceptance remain gated.

## Exact reviewed bytes

Normal merge `883604669245e697f59ebf730f568158491da332` preserves the grant and CORE history; the extra parent-tree file over the grant is the prior CORE pooler-review handoff. All13 candidate files match clean CORE HEAD and their handoff hashes; patch whitespace checks pass. Shared router/startup/env, persistence, manifests/lockfile and grants are unchanged. SHA-256 paths relative to `imulab-backend/`:

| File | SHA-256 |
| --- | --- |
| `src/application.mjs` | `f3ce143498e2e7b980bee34cf3d605f3d4ad4fc58e612b5bdf4f1780ab86f69b` |
| `src/auth/applicationSession.mjs` | `3df60e3f3624287e132011fbeae2a5f78590db7891e346598435fcc1fd89e4c7` |
| `src/auth/sessionAuthority.mjs` | `44b9136e1a2736a9ad4a8f96f5e1ba0ba30682cef17b33a4c19eae5f5b88e1d8` |
| `src/handlers/sessionHandlers.mjs` | `097bb31e07686ac80dbd3654a820795336703c1480f22448ab853631e0fba8d6` |
| `src/http.mjs` | `84343b3e9febdef43cf5c6ef034c31d1bf64ec2cff2170c1d935761c064fc404` |
| `test/core/sessions/store-fixture.mjs` | `17c05d04b659b7a3c00a8a75e4064b58117dd007f4722649d5b42bdadc9c8386` |
| `test/core/sessions/http-local-only.mjs` | `f2253877d346f6c0055a5f02713693bb9e01603a43c1dfe651fd78cc128774e8` |
| `test/core/sessions/application-http-fixture.mjs` | `2cf8bcab7c127e29c7e17f703957c6f66777391a02705c01a39962f241532f42` |
| `test/core/sessions/application-http.test.mjs` | `527fe7b7927a98cecb3ea6b02d8ef1da38ff1a80ae55c3937a7fb96143d99e27` |
| `test/core/sessions/application-router.patch` | `d113b8f944958b3fe801197d05d582629469254e2afa3ff50d04e73b41bc4dfd` |
| `test/core/sessions/APPLICATION-HTTP-CONTRACT.md` | `741994ba3c88d95074ca99158b8e5744f3123efef9fc54d467f1fc9bfffe5962` |
| `test/core/sessions/APPLICATION-HTTP-HANDOFF.md` | `db797a7960039f0e4adca0fdf80eae8a3d0a63f54d85073c168918d421bf3f6a` |
| `test/core/sessions/APPLICATION-MANAGED-PROPOSAL.md` | `7cd7cebc6232fedfc61c8b6847663275d5fcf74bbb5ce96cdf2823ec5cf70ba9` |

Only this QA report and the targeted QA regression are changed. Return the corrected narrow HTTP boundary to QA; no wider implementation or managed release is inferred.
