# QA-01 implementation and QA-02 fixtures

Current scope: `SELECTED_ADAPTER_PREPARATION.md` records TL-02 **1.0.0 FROZEN**, the clean merge of `ce3fffd`, and selected Supabase Auth/PostgreSQL fixture/scaffold preparation. The adapter is unbound; A45, C10 and 300 blocked cases are retained. Earlier NOT_FROZEN statements are historical, not the current contract state.

Latest bounded fixture reconciliation: `QA02C_INTERIM_POLICY.md` records the TL-authorized ten endpoint-specific lockdown/hold expectations. It preserves all remaining A45 failures, future enabled-route 401 controls and 300 blocked cases. Earlier results below and in the compatibility report remain historical, not a QA-02 pass.

Current compatibility update: `INTEGRATION_COMPATIBILITY.md` records application snapshot `ed91dcd` (including `ac5c491`, LAB and EXP draft integration). The historical counts and acceptance table below describe the original starting scope, not current source failures. The original evidence is preserved; current typecheck and full lint now pass, while access-policy integration remains blocked.

Authorized starting scope: independent QA checks and fixtures on `codex/sprint-qa-release`, application baseline `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`. Application runtime, package files, router, provider, shared types and migration registration remain with their assigned editors. This work grants no release or deployment approval.

## Reproduce locally

Use Node **24.13.0** and npm **11.6.2**, matching CI. From the repository root:

```sh
npm ci --prefix imulab-client --ignore-scripts --no-audit --no-fund
npm ci --prefix imulab-backend --ignore-scripts --no-audit --no-fund
node ops/qa/run.mjs all --output /tmp/imulab-qa-evidence
```

Lifecycle scripts are disabled for these source checks; this does not validate native builds. Both manifests and lockfiles remain unchanged. No new npm dependencies were added. Network is needed only for installing locked dependencies. CI uses seven independent jobs so type/lint failures do not hide backend, contract or security results.

Run one check with `node ops/qa/run.mjs <check> --output <directory>`, where check is `type`, `lint`, `lint-full`, `syntax`, `lab`, `contracts`, `security` or `audit`. Omitting the output directory creates a unique temporary evidence directory. `summary.json.commit` is the tested HEAD; `dirty` identifies uncommitted changes. `historicalInventorySnapshot` replaces the legacy `applicationSnapshot` field and labels only the historical provider-inventory baseline, not the current tested application revision. Historical evidence is not rewritten. Branch, tool versions, platform, command exits and matrix blockers remain recorded. Logs are retained even on failures. Use a fresh output directory for each candidate.

`all` and `security` deliberately exit nonzero at this baseline. No allowlist, `continue-on-error`, expected-failure suppression, skipped assertion or `todo` converts a known security defect into success. Even if the runnable regression subset becomes green, the security lane remains BLOCKED until the real session/grant integration adapter and remaining matrix cases are implemented. Passing the `contracts` lane means fixture/inventory checks passed only.

## What is checked

| Check | Evidence |
|---|---|
| Type | Existing TypeScript compiler, full client `--noEmit` |
| Lint | Existing `CI=1 npm run lint`, offline with dotenv loading disabled |
| Syntax | Every backend `.mjs` outside dependencies/hidden directories, including the connectivity script as syntax only |
| Lab | Existing backend `npm run check`, preserving adapter/canonical assertions |
| Contracts | All BackendContract/provider methods, actual captured HTTP paths, all router signatures, representative request/response DTOs, alternate global route and 401/403/500 propagation |
| Fixtures | All protected routes have anonymous/forged/expired/cross-user/cross-role/revoked cases; missing endpoints cannot count as denied-access successes |
| Security | Strict anonymous/forged denial on every routed protected signature, recursive credential redaction, and revoked-grant alternate-route regression |
| Audit | Original accepted audit reproducer, byte-identical, run under QA isolation; observation only |

Coverage follow-up: the installed Expo default lint inputs are only `src`, `app` and `components`. `FULL_CLIENT_LINT_WARNINGS.md` retains the earlier explicit full-directory scan. The compatibility update adds `lint-full` to the QA runner and CI, reporting tracked-source, generated `.expo`, and other warnings separately without editing or suppressing generated files. The default `lint` lane is retained and does not claim exhaustive coverage.

The source inventory is deliberately specific to the current handwritten router. A router structural change, new method, request path change or stub implementation change requires QA fixture review. It does not infer functional coverage from source presence. The inventory's 63 methods are not unique endpoints: 29 routed (six unconditional empty-array stubs, one generated workspace placeholder, 22 unverified), 33 missing and one no-op. See `API_INVENTORY.md` for every method.

The DTO fixtures record the current wire shape for a synthetic panel, safe legacy login user, cycle projection and unknown-route error. They are not the unfrozen TL-02 DTO candidate. Projection tests call the real mapper/handler without asserting authorization; security tests exercise the router separately. Legacy login success is not trusted-session proof. The cycle fixture intentionally preserves the currently returned disconnected cached summary so the strict access tests can detect its exposure.

## Isolation and retained reproducer

Tests run in-process with fresh temporary JSON stores and two synthetic athletes/coaches. They do not start a listener or import the server startup module. Runtime `.env` loading is avoided, vendor environment variables are cleared, and `fetch`, HTTP(S), TCP/TLS and datagram outbound transport are blocked. Only the Anthropic SDK is replaced at its external boundary; it records attempted calls and fails locally. Application routing and authorization are never mocked. Lab assertions retain their original temporary fixture store. Process exit removes the security harness's own temporary directory.

The accepted `audit-probe.mjs` is retained at `tests/security/fixtures/audit-probe.mjs`. Its SHA-256 is `545b0b12bbb312903eec1c9b5b529b875926842718141d0df2e878a54fa567d4`, equal to the accepted integration copy. It is a historical reproducer for `a6f4acf`, not compatible with later provider imports. The `audit` lane now runs `tests/security/audit-probe.mjs` with the current provider loader and independent synthetic fixtures. New QA work does not change accepted audit documents.

## QA-02 fixture boundary

The matrix expands 59 distinct endpoint signatures into 354 cases: 54 runnable anonymous/forged regressions and 300 blocked cases (108 requiring real actor/session integration; 192 covering 32 missing endpoint signatures). It includes global/client/partner alternatives, admin, AI, direct cycle, sharing and directory export. Nine additional consent scenarios cover marker/system filtering, separate grants, expiry/revoke on open screens, reviewers and cached PDF export. There is no server PDF endpoint at the baseline; its client-side cache/export scenario needs the later UI integration harness.

Expired and revoked credentials must first be issued by the real authority, pass a positive control, then expire/revoke through the real lifecycle. A made-up “expired” bearer is merely another forged token and is not accepted as expiry evidence. Cross-user and cross-role cases also require real authenticated positive controls. A 404 from an absent export/admin/grant route is missing implementation, not proof of authorization. Existing stub routes cannot satisfy authorized positive controls.

Every integrated denial must also assert no unauthorized fields, writes, queues, vendor calls or AI context. Grant revocation and session revocation are separate cases. Future collection policies must verify filtered items, counts and pagination; exact 403/404/empty-list semantics await the frozen TL contract. The proposed reviewer/expert identities use the existing role vocabulary plus capabilities/assignments, not new application roles.

## Acceptance and remaining dependencies

| Ticket criterion | Starting-scope status |
|---|---|
| QA-01 reproducible CI from lockfiles | Implemented; local installs and all seven lanes exercised; hosted GitHub run awaits integration |
| QA-01 type/lint known errors resolved | NOT MET: FE-01, LAB-01 and COACH-01 owner fixes required |
| QA-01 missing methods identified | Met: all 63 methods compared against 37 routed signatures |
| QA-01 stubs excluded from functional coverage | Met: six stubs, one placeholder, one no-op explicitly classified; zero functional integration claims |
| QA-01 route/DTO fixtures and audit reproducer | Implemented; accepted reproducer retained byte-for-byte |
| QA-02 six negative access classes and critical surfaces | Fixtures prepared; immediate regressions remain failing |
| QA-02 passing access-policy integration | NOT MET: CORE-05/CORE-06, COACH-03/COACH-04, frozen TL-02 and client cache/transport work required |

`QA_TL_HANDOFF.md` records shared-integration requests and the review of TL-02. `BASELINE_RESULTS.md` records observed failures and owners. Neither fixture success nor a backend syntax/lab pass establishes release readiness.
