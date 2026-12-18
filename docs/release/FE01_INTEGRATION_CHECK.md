# Accepted FE-01 integration comparison

18 September 2026. Independently checked a clean, temporary source archive of integration commit `db4b487729fb288e435b23f2750a895a3beff0aa`, which contains FE-01 owner commit `77306f81024c8a8e8e3ddb58d4ee166b4d2ab2dc` accepted at merge `035e0ba`. Client tree: `d75b62f13e29e8e0d7e761afec8c6a3ac2d8ea98`.

The only application-source difference from `a6f4acf` is `SlidingPillTabBar.tsx`. Both packages' manifests/locks and backend sources are unchanged. The QA worktree remains on its existing branch without a merge, reset, rebase or runtime edit. The original `BASELINE_RESULTS.md` and its evidence continue to describe the original application baseline.

Dependencies were freshly installed from the archived client lockfile using `npm ci --offline --ignore-scripts --no-audit --no-fund` with Node v24.13.0/npm 11.6.2. All tracked client files were compared to their Git blob hashes after checks; no source differences were found. No server or vendor service was started.

| Check | Result on db4b487 | Remaining owner |
|---|---|---|
| Full client `tsc --noEmit --pretty false` | FAIL: same three errors | LAB-01: duplicate panel style and hba1c; COACH-01: missing TrendPoint |
| Full `CI=1 npm run lint`, offline/no dotenv | FAIL: one error, four warnings | LAB-01: duplicate markerRangeOptimal; warnings remain with LAB/COACH |
| SlidingPillTabBar hook lint failures | All eleven absent | FE-01 accepted fix verified in this source-check scope |

Exact commands, exits and normalized diagnostics are in `evidence/fe01-integration-check.json`. Native tab transitions/reduced motion were not exercised. Backend/security suites were not repeated because their application inputs did not change; earlier results must not be relabelled as a new passing integration run.

TL-02 remains NOT_FROZEN. QA-01 still lacks a green client baseline until LAB-01 and COACH-01 land. QA-02 still requires CORE/COACH session, policy and grant implementations. No additional scope or release approval is inferred.

The updated TL ownership tool was also exercised read-only using `--worktree` against the existing QA commit `01b56a8`: all 23 files passed. The central ownership map and script remain unchanged by QA.
