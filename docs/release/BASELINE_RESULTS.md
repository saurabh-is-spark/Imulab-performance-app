# QA starting-scope verification

Date: 18 September 2026. Application baseline: `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`. Branch: `codex/sprint-qa-release`. Environment: macOS arm64, Node v24.13.0, npm 11.6.2. Both dependency trees installed from unchanged lockfiles; backend succeeded offline, client required one uncached dependency and completed with approved registry access. Lifecycle scripts, audit and funding calls were disabled.

These results verify the QA harness against the unchanged application baseline. The exact committed harness run is recorded in `evidence/baseline-summary.json`; command logs are summarized below. Hosted GitHub CI has not run. No release is authorized.

| Check | Observed result | Owner/dependency |
|---|---|---|
| Client typecheck | FAIL: 3 errors | LAB-01, COACH-01 |
| Client lint | FAIL: 12 errors, 4 warnings | FE-01, LAB-01; warnings with domain owners |
| Backend syntax | PASS: 27 modules, including connectivity script checked without executing it | QA-01 syntax only |
| Backend existing lab check | PASS: adapter/canonical assertions retained | LAB fixture scope only |
| Contract/inventory/isolation/fixture checks | PASS: 14 tests; no skipped/todo tests | QA-01 harness and QA-02 fixture integrity only |
| Strict access/redaction regressions | FAIL: 58/58; no skipped/todo tests | CORE-01/CORE-06; COACH-04 for full integration |
| Accepted audit reproducer | Reproduces unsafe baseline observations; exit 0 denotes observation, not security acceptance | Byte-identical accepted script |
| Workflow syntax | YAML parsed successfully with the existing installed YAML package | Hosted execution and TL review pending |

## Known client failures

| Source | Observed defect | Owner |
|---|---|---|
| `imulab-client/app/(protected)/(client)/panel/[id].tsx:1535` | Duplicate `markerRangeOptimal`; TypeScript TS1117 and lint error | LAB-01 |
| `imulab-client/lib/markerSystems.ts:109` | Duplicate `hba1c`; TypeScript TS1117 | LAB-01 |
| `imulab-client/app/(protected)/(partner)/clients/client-results.tsx:275` | Missing `TrendPoint`; TypeScript TS2304 | COACH-01 |
| `imulab-client/components/SlidingPillTabBar.tsx:132` | Eleven conditional-hook errors through line 207 | FE-01 |

Warnings remain: unused `ScrollView` in panel detail; unused `HealthScoreBadge` in results; unstable `stackItems` memo dependency in stack; unused `privacyGateAcknowledged` in coach results. QA does not edit those owners' runtime files.

## Known security failures

The 58 strict failures comprise 54 anonymous/forged requests across all 27 protected router signatures, three independent credential-redaction assertions, and one revoked-grant alternate-route regression. Denial assertions expect 401 before data, mutations or vendor work. They fail on 200 reads, 201 fixture-only lab order creation, 400 validation responses and 500 AI responses. A 400/500 is not an authentication denial. The AI SDK is stopped at the synthetic boundary; no vendor request is sent.

- Anonymous and forged requests expose global/client/partner panels, users, consent, wearable/cycle and admin paths. Empty stub arrays are still unauthorized 200s and do not establish functional coverage.
- User lookup returns a password field. Synthetic `passwordHash` and `salt` sentinels also survive current list/login object spreading. Output records field names only, not credential values.
- Revoking the seeded coach grant does not protect alternate anonymous client/global result routes. Full authenticated coach revocation remains blocked on real sessions and COACH-04.
- The original reproducer still reports three anonymous synthetic panels, public password-field presence, invalid-bearer 200, zero panels for system-only scope and zero revoked partner panels versus three through the alternate anonymous client route.

## Coverage and evidence limits

All 63 provider methods are inventoried: 33 missing, one no-op and 29 routed. Routed methods include six unconditional empty-array stubs and one generated workspace placeholder; the remaining 22 are explicitly unverified. No routed method is counted as passing functional integration.

The QA-02 endpoint matrix has 354 cases: 54 runnable failures and 300 blocked fixtures. Nine consent scenarios and 18 TL-02 negative proposals are specified separately. Missing endpoint 404s, handmade expired tokens, fixture validation and stub success do not satisfy access-control acceptance. Real issued sessions, lifecycle controls, owner positive controls and current grants remain required.

No app launch, physical-device test, native build, vendor service, external order, payment, production store, deployment, restore drill or hosted CI run is claimed. No runtime, package, shared contract/router/provider/layout or migration files were changed. See `QA_TL_HANDOFF.md` for integration requests and owner dependencies.
