# Full client lint warning register

18 September 2026. All 18 reported warnings are independently reproduced and mapped below. Every entry has ESLint severity **warning (1)**. QA review priorities are separate from ESLint severity and from ticket acceptance; they do not authorize additional implementation scope.

## Exact input and result

- QA checkout: `c1093d7`, unchanged application baseline `a6f4acf`: full ESLint reports **13 errors, 18 warnings** across 115 files.
- Clean accepted-FE-01 client snapshot: `db4b487`, client tree `d75b62f13e29e8e0d7e761afec8c6a3ac2d8ea98`: full ESLint reports **2 errors, 18 warnings** across 115 files.
- Observed integration HEAD `084157c` has that exact same client tree. Its uncommitted TL shared edits are excluded; these findings must not be presented as validation of the dirty candidate or of later first-wave merges.
- Command: `node node_modules/eslint/bin/eslint.js . --no-cache --format json --output-file <temporary-report.json>`. Both runs exit 1 because of errors. No `--fix` or warning suppression is used.

Node v24.13.0/npm 11.6.2 and existing lockfile dependencies were used. The isolated snapshot was already installed from its lockfile for the FE-01 comparison. The QA checkout, main, integration shared files and runtime source remain unchanged by this review. Structured evidence is retained in `evidence/full-client-lint-warnings.json`.

## Why earlier records show four warnings

The installed Expo CLI defaults to `src`, `app` and `components` (`node_modules/expo/node_modules/@expo/cli/build/src/lint/lintAsync.js:90`). The package script is `expo lint` with no wider inputs. It omits findings in `auth`, `lib` and `services`.

The full explicit `.` scan finds 14 additional warnings and LAB’s duplicate `hba1c` lint error. Earlier `npm run lint` results are accurate for that narrower command, but are not full-client coverage. After FE-01, default Expo lint has one error/four warnings; full ESLint has two errors/18 warnings. QA/TL should include the explicit full scan in the CI gate at integration; no package or CI configuration is changed by this evidence-only follow-up.

## Owner and severity summary

| Primary editor | Warning count | Assessment |
|---|---:|---|
| TL | 10 | Array-type style and duplicate imports in shared types/mock DB/providers/API facade |
| ATHLETE | 2 | One auth callback dependency review; one unused style import |
| LAB | 2 | Unused display imports |
| COACH | 2 | Memoization churn; unread consent-acknowledgement state needs UX review |
| WEAR | 2 | Array-type style in native health service |

There are no CORE- or COMMERCE-owned warning files in this tested client tree. Shared provider/type warnings remain TL-owned even where CORE or COMMERCE supplies a proposed change. Ownership is taken from the accepted sprint map at `db4b487`, not inferred from feature names.

## All 18 warnings

Paths below are relative to `imulab-client`; line numbers identify the tested baseline.

| File | Owner | ESLint rule | QA priority | Assessment |
|---|---|---|---|---|
| `app/(protected)/(client)/panel/[id].tsx:6` | LAB | `@typescript-eslint/no-unused-vars` | P3 cleanup | Unused import cleanup |
| `app/(protected)/(client)/results.tsx:8` | LAB | `@typescript-eslint/no-unused-vars` | P3 cleanup | Unused import cleanup |
| `app/(protected)/(client)/stack.tsx:78` | COACH | `react-hooks/exhaustive-deps` | P3 cleanup | Memoization churn; no incorrect result demonstrated |
| `app/(protected)/(partner)/clients/client-results.tsx:143` | COACH | `@typescript-eslint/no-unused-vars` | P2 review | Consent UX state is assigned but unread; server authorization is a separate requirement |
| `auth/AuthContext.tsx:208` | ATHLETE | `react-hooks/exhaustive-deps` | P2 review | Auth callback dependency review; no new auth defect proven |
| `lib/mockDb.ts:30` | TL | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `lib/mockDb.ts:71` | TL | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `lib/mockDb.ts:72` | TL | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `lib/tabBarStyles.ts:1` | ATHLETE | `@typescript-eslint/no-unused-vars` | P3 cleanup | Unused import cleanup |
| `lib/types.ts:564` | TL | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `services/api.ts:32` | TL | `import/no-duplicates` | P3 cleanup | Duplicate import cleanup |
| `services/api.ts:49` | TL | `import/no-duplicates` | P3 cleanup | Duplicate import cleanup |
| `services/deviceHealth.ts:137` | WEAR | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `services/deviceHealth.ts:143` | WEAR | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `services/providers/mockBackend.ts:67` | TL | `import/no-duplicates` | P3 cleanup | Duplicate import cleanup |
| `services/providers/mockBackend.ts:84` | TL | `import/no-duplicates` | P3 cleanup | Duplicate import cleanup |
| `services/providers/mockBackend.ts:346` | TL | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |
| `services/providers/mockBackend.ts:2432` | TL | `@typescript-eslint/array-type` | P3 cleanup | Type-style cleanup |

P2 here means inspect behavior before closing the affected future auth/consent work; it is not proof of a new security vulnerability. The auth memo omits `updateSessionUser` from its dependency list. The consent acknowledgement value is written but never read, while modal visibility uses separate state; this warning alone neither proves nor fixes server authorization. P3 entries are cleanup or memoization efficiency issues with no incorrect result demonstrated by lint.

## Compile blockers and ticket acceptance

The current QA baseline still fails typecheck with three errors:

| File | Error | Fix owner |
|---|---|---|
| `app/(protected)/(client)/panel/[id].tsx:1535` | TS1117 duplicate `markerRangeOptimal` | LAB-01 — LAB |
| `lib/markerSystems.ts:109` | TS1117 duplicate `hba1c` | LAB-01 — LAB |
| `app/(protected)/(partner)/clients/client-results.tsx:275` | TS2304 missing `TrendPoint` | COACH-01 — COACH |

**Both LAB-01 compile failures remain. ATHLETE is not their fix owner.** The accepted FE-01 snapshot removes all eleven tab-hook lint errors and leaves both LAB duplicate-key lint errors. The COACH compile defect also remains in the tested baseline; this does not adjudicate an unintegrated owner candidate.

FE-01’s accepted hook fix is separate from these inherited warnings. This lint review does not accept or reject CORE-01/02 safeguards, COACH-02 fixtures, WEAR-01 callback/readiness behavior or COM-01 mappings. Those tickets require their own reviewed changes and focused evidence. No permission, fixture, live integration or release gate is relaxed. TL-02 remains NOT_FROZEN and QA-02 passing policy integration remains blocked.
