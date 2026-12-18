# QA integration compatibility update

Application snapshot: `ed91dcdd59e6525d4892ef0ec22870cf6a624561`. The clean QA branch synchronized first to authorized `ac5c491`, then to the announced committed snapshot containing LAB `da88614` and EXP draft `453c042`. QA merge commits are `f469420` and `6c87c39`; no rebase/reset or main/integration branch change was made. All new edits are QA-owned. Application sources match `ed91dcd` exactly.

The original `a6f4acf` baseline evidence, accepted `c1093d7` FE-01 comparison, earlier full-lint register, and original audit reproducer remain unchanged. Their failures describe their original snapshots. The current API inventory and executable harness are updated rather than treating valid holds and projection changes as harness defects.

## Compatibility changes

- The provider VM loads real HTTP, Garmin hold, wearable-definition and support modules through an explicit dependency allowlist. It fakes only the HTTP boundary and returns representative session/user/list/wearable response fixtures. Unknown imports still fail closed.
- User tests verify safe normalization, null-avatar compatibility, removal of unexpected credential/private fields, null results and preserved 401/403 errors. Provider DTO normalization is not server authorization evidence.
- All four Garmin lifecycle methods must reject before HTTP. The non-Garmin branch is captured separately and remains unimplemented. Stale provider flags, capabilities, insight, sync and admin responses cannot lift the Garmin hold. Server OAuth/callback/webhook 503 responses and empty cycle projection have separate hold assertions.
- Synthetic backend seeding explicitly defaults to production-mode **in-process handler tests**; it does not start production. Only the demo login DTO/redaction cases opt into isolated demo mode. Production login must remain 503. Demo tokens are never represented as trusted sessions.
- AI negatives receive an invented test-only API key with the SDK intercepted at its external boundary. This prevents missing vendor configuration from being mistaken for access control; no paid/live request is made.
- The new current audit safely records lookup/list/roster 403, hidden cached cycle data, remaining anonymous/forged panel reads and the revoked-grant alternative-route bypass. It records provider capture and source route presence without executing write/vendor methods. The historical script remains byte-identical and has a hash regression test.
- QA CI now includes `lint-full`, invoking uncached ESLint on `.`. Existing `npm run lint` remains a separate narrower check. Generated warnings are classified, not edited or suppressed.

## Validation

Commands from the repository root:

```sh
node ops/qa/run.mjs all --output /tmp/imulab-qa-compat-evidence
node --import ./tests/security/network-guard.mjs --test imulab-backend/test/lab/*.test.mjs imulab-client/test/lab/*.test.mjs
```

| Check | Result |
|---|---|
| Full client typecheck | PASS; LAB duplicate-property and COACH TrendPoint compile errors are absent |
| Default Expo lint | PASS; zero errors, three warnings in its narrower target set |
| Full uncached ESLint `.` | PASS; zero errors, 17 tracked-source warnings, no generated warning in the QA checkout |
| All backend `.mjs` syntax | PASS: 42 modules |
| Backend `npm run check` | PASS: existing lab adapter/canonical assertions and 16 CORE tests |
| QA contract/fixture/isolation tests | PASS: 22 tests |
| LAB-owned suites rerun independently | PASS: 41 tests; fixture/projection scope, not LAB-04/05 authorization/persistence acceptance |
| Strict QA security suite | FAIL: 55 assertions unmet, 3 credential-redaction checks pass; no skipped/todo tests |
| Current audit | OBSERVATIONS captured; not an integration pass |

Exact committed-run metadata and normalized observations are retained under `evidence/integration-compatibility.json`. Dependency versions/lockfile hashes are unchanged. Hosted GitHub CI and device behavior are not claimed.

## Access policy remains blocked

All 54 anonymous/forged assertions still require **401**, and the revoked-grant alternate-route assertion is unchanged. No accepted 403/503 hold is substituted for a trusted-actor assertion. The 55 strict mismatches break down as 35 responses with 200 (including the bypass), 2 fixture-only 201s, 2 validation 400s, 6 unavailable-user 403s, 6 stubbed-AI 500s and 4 Garmin-hold 503s. This is an unmet target-policy count, not 55 newly exposed capabilities: safe permanent holds are separately confirmed by contract tests.

The direct cycle route now returns no cached cycle details, and user lookup/list/roster are closed. Those are real safety improvements but do not implement actor verification. Production startup is still blocked by the CORE guard. Direct in-process route probes deliberately expose policy gaps without bypassing that guard on a listening service.

The matrix retains 354 cases: 54 runnable target-policy negatives and 300 blocked cases. The two missing Garmin connect/disconnect backend paths remain in the matrix despite the client hold; missing routes and holds cannot erase required future policy scenarios. Expiry, revoked issued sessions, cross-user/role positive controls and COACH revoke propagation still require CORE-05/06, COACH-03/04 and frozen TL-02. The runner remains nonzero for security even if the runnable subset later passes while integration cases remain blocked.

## Warning classification

Current tracked warnings: TL 10; ATHLETE 2; COACH 2; WEAR 2; LAB 1. All are ESLint warnings, independent of first-wave acceptance. The two behavioral-review items remain the auth memo dependency (ATHLETE) and unread consent acknowledgement state (COACH); 15 are cleanup or memoization-efficiency items. No new correctness/security defect is inferred from a warning alone.

TL's reported 18-warning run includes the same 17 tracked warnings plus one generated `.expo/types/router.d.ts` unused-disable warning. That generated file is absent from this QA checkout and was not created, edited or suppressed to equalize counts. The runner now records generated warnings separately when present. FE-01 hook errors remain fixed, and LAB-01 compile errors are now fixed on this snapshot; neither should be obscured by warning totals.

## Integration handoff

Review/merge QA files against application base `ed91dcd`; the earlier `a6f4acf` ownership comparison includes legitimate domain synchronization and is no longer the appropriate diff base. The TL-owned ownership gate is used without editing it. No shared package/config/router/provider/layout/type or runtime fix is included in the QA change set. `API_INVENTORY.md` details all 63 outcomes and the unchanged 33 missing intended backend paths.

This update authorizes no feature activation, vendor service, payment/order, release or deployment. Main remains at `a6f4acf`; TL-02 remains NOT_FROZEN.
