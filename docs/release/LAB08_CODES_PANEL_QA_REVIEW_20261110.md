# Independent QA review: Alderley codes APOB, ZN, CU and the PerformanceBaseline panel

10 November 2026. Reviewer: independent QA (did not write the code). Candidates: commits `7162385` (map Alderley's confirmed codes for ApoB, zinc and copper) and `b58f6ff` (add the Performance Baseline as an orderable Alderley panel) on branch `claude/core06-lab`, over the LAB-07 candidate accepted with conditions on 4 November. Nothing was committed or pushed, no migration, install, recovery or operator script was run, no network, staging, vendor endpoint or credential was used. Local disposable PostgreSQL 17.6 under the suite's network guard (Unix sockets only), vendor replaced by a scripted `fetchImpl`. Source files were not changed; my probes are in `imulab-backend/test/lab/qa-probes/lab08-codes-panel-probes.test.mjs` (uncommitted). Mutation checks ran on a scratch copy outside the repository, restored and diffed identical afterwards.

## Scope

| Commit | Files reviewed |
| --- | --- |
| `7162385` | `src/lab/markerCatalog.mjs` (+3 definitions: `apob`, `zinc`, `copper`), `src/lab/adapters/alderley.mjs` (+3 rows: APOB, ZN, CU), `test/lab/alderley-codes.test.mjs` (new), sprint notes |
| `b58f6ff` | `src/lab/orderCatalog.mjs` (`PERFORMANCE_BASELINE_CODES`, `PerformanceBaseline` entry), `test/lab/performance-baseline-panel.test.mjs` (new), one expectation in `test/core/lab/qa-probes/lab-multilab-probes.test.mjs`, sprint notes |

Vendor inputs taken as supplied facts, not verified: codes APOB, ZN, CU (`ALDERLEY_VENDOR_ANSWERS_20261110.md`); `testPanel` "up to about 500" characters (`ALDERLEY_VENDOR_ANSWERS_20261102.md`, answer 2).

## Verdict

**ACCEPT WITH CONDITIONS at local scope.**

The three definitions follow the catalogue shape exactly, sit in existing systems, and introduce no key, name or alias collision (probe 1). The adapter resolves APOB, ZN and CU from the map before any name fallback, including padded or lower-case codes; a misleading name cannot redirect a mapped code (probe 2). Nonnumeric results for the new markers persist as null with their source range, and the client-facing projection shows the catalogue display names (probe 2). The 288-character panel string passes the order-body validator, the outbound grammar (`[A-Z0-9+]{1,500}`, 500 accepted and 501 refused) and the record text bound, and reaches the vendor, the order record and the raw payload untruncated through the reviewed server with the shipped catalogue (probe 3, H1). The first-order tool accepts `--panel PerformanceBaseline` and prints the full string in a dry run without sending (probe 3). Placing the panel needs only the existing `blood.order` grant; without it the request is 403 with no record and no call (probe 4, H2). The three existing panels are byte-identical (probe 3). Frozen contracts are untouched: the two commits change only `docs/technical-lead/sprint/*` and the backend lab files, and the frozen artifact hash test passes.

The condition is the prototype router: its adapter name fallback does not know the new panel, so a prototype order named PerformanceBaseline without an explicit code would be sent with PowerForm's seven codes (F1). The reviewed order path is not affected. Nothing has been ordered with this panel; no runtime acceptance is claimed.

| Question in the brief | Verdict | One line |
| --- | --- | --- |
| Shape and systems of the three definitions | HOLDS | Keys `aliases, key, name, system` only; ApoB in Cardiovascular, zinc and copper in Vitamin & Nutrient Status; 70 definitions, no duplicate key, no alias claimed by two keys. |
| Downstream unchanged for existing markers | HOLDS | `applyImulabDisplayRanges` is identity; `mapToPanel` and `project` read the catalogue only for display names; 72 map rows, no duplicate code, every row's key in the catalogue. Source-range and nonnumeric suites pass unchanged. |
| Frozen contracts untouched | HOLDS | `git diff --stat 7162385~1..b58f6ff`: no file under `docs/claude-handover`, no contract fixture or freeze manifest; `frozen-alignment.test.mjs` hash checks pass in every run. |
| 288-character string through every validator, no truncation | HOLDS | Probe 3 and H1: `validateOrderPlace`, `orderPayload`, `requireText`, order record `testPanelCode`, raw outbound payload `testPanel`, vendor call body all equal the catalogue string. |
| First-order tool accepts the panel | HOLDS | Probe 3: dry run, `"testPanel": "<288 chars>"`, zero fetches, key never printed. |
| Only `blood.order`, nothing widened | HOLDS | Policy guard knows no panel name; H2 403 `ACCESS_DENIED`, zero orders, zero calls. |
| Tests meaningful | HOLDS WITH NOTES | 9 mutations in a scratch copy, 8 caught (table below); the uncaught one is an inert duplicate adapter row (N3). |
| Name collision or alias problem | HOLDS | Pre-change fallback already produced `zinc` and `copper` by name; ApoB moves from name-derived `apolipoprotein_b` to `apob` (N1). Map wins over name (probe 2). |

## What I ran

From `imulab-backend`, Node 24.13, `--test-concurrency=1`, `TMPDIR=/private/tmp` and the two `CORE04_*` variables from the brief, `--import ../imulab-client/test/transport/register.mjs`, files listed by `find test/core/lab test/lab -name '*.test.mjs' | sort`. Counts are the runner's, subtests included. No network attempt in any probe (`networkAttempts` empty) and no SQL statement carried the API key.

| Command | Result |
| --- | --- |
| Combined run, 14 files, before my probes existed | 133 of 133 pass (15.7 s) |
| `node --test test/lab/qa-probes/lab08-codes-panel-probes.test.mjs` (mine, final) | 7 of 7 pass (1.5 s): 4 unit probes, 2 HTTP probes H1 and H2 |
| Combined run, 15 files, with my probes, run twice | 140 of 140 pass, both runs |

The known LAB-06 `place once` transaction-conflict flake did not appear in any of the three combined runs. Two early failures of my own file were probe bugs (a sample identifier outside the `SAMPLE_ID` grammar, and expecting 409 after a settled order where the one-open-order rule only counts pending or sending), fixed in the probe, not in source.

Mutation checks (scratch copy of `src` plus the two author tests; `pass/fail` of the two tests):

| Mutation | alderley-codes | performance-baseline-panel |
| --- | --- | --- |
| Adapter row ZN removed | fail | fail |
| Adapter APOB mapped to `apolipoprotein_b` | fail | pass |
| Panel drops CU | pass | fail |
| Panel appends a duplicate ZN | pass | fail |
| Seed order of ZN and CU swapped | pass | fail |
| Catalogue definition `zinc` removed | fail | pass |
| Panel code typo ZN to ZINC | pass | fail |
| Seed reinstates HCY | pass | fail |
| Duplicate APOB row with a wrong key appended after the correct row | pass | pass (N3) |

## Findings

Severity: BLOCKING stops acceptance; SHOULD FIX before the step named; NOTE is information for TL.

### F1. SHOULD FIX (before any order is placed through the prototype router, or close that route). The prototype adapter's panel-name fallback sends PowerForm's codes for a panel named PerformanceBaseline

`src/lab/adapters/alderley.mjs` `defaultTestPanel(panelName)` knows proedge, strongstate and powerform and returns the PowerForm string for anything else. `src/handlers/labOrderHandlers.mjs:61-64`, mounted at `src/router.mjs:153` (`POST /clients/:id/panels` in the prototype router), uses it whenever the body carries no `testPanelCode`. Probe 3 asserts the observed value: `defaultTestPanel("PerformanceBaseline") === "AB12+B12+ALT+ALP+ALB+GGT+HBA1"`. The order would be named PerformanceBaseline in the record and sent as seven PowerForm codes. The reviewed order path (`src/auth/applicationOrders.mjs`) takes the code from `ORDER_CATALOG` and is not affected; the catalogue and the adapter fallback now disagree on what the panel names mean.

Fix: have `defaultTestPanel` read `ORDER_CATALOG` (or refuse an unknown name) so one table defines panel codes, or record that the prototype order route is out of scope for this panel.

### Notes

| ID | Where | Observation |
| --- | --- | --- |
| N1 | `src/lab/adapters/alderley.mjs` `resolveMarkerKeyFromLabCode` | Before `7162385` the name fallback already produced `zinc` and `copper` for ZN and CU (same keys as now, but without a catalogue definition). APOB produced `apolipoprotein_b`; it is now `apob`. No persisted ApoB observation exists in this evaluation copy; any environment that ingested ApoB earlier would hold it under the old key. Verified by running the parent commit's adapter in a scratch copy. |
| N2 | `src/lab/seed.mjs:96-101` | The demo seed ingests the same 65 markers as panel name `Performance Baseline`, code `PB01`, price 249, while the orderable panel is `PerformanceBaseline`, the 288-code string, price 0. Demo mode only, no runtime conflict, but two names and two prices for one product; align before any product copy or price is approved. |
| N3 | `test/lab/alderley-codes.test.mjs` | `ALDERLEY_MARKER_MAP.find` and the adapter's own lookup both take the first row, so a later duplicate row with a wrong key is inert and the test passes. The panel test checks adapter coverage but not catalogue definitions for the panel's codes. My probe 1 asserts no duplicate code and every map key in the catalogue. |
| N4 | `src/lab/adapters/alderley.mjs:152` | The in-memory store's `lookupMarkerKey` is consulted before the static map. The store is seeded from the same map in demo mode and is empty otherwise, so no stale mapping can override APOB, ZN or CU here; recorded because a persisted `lab_marker_map` row would take precedence if one were ever loaded. |
| N5 | `src/lab/orderCatalog.mjs` header | Still states the panels "have not been confirmed by Alderley as orderable panels". True for PerformanceBaseline as a whole: only the three codes are confirmed; the 65-code string, the SST tube for zinc and copper and the vendor's "about 500" limit are stated, not tested. |
| N6 | `test/lab/alderley-codes.test.mjs` | The inline results fixture repeats the seed's units and ranges by hand; if the seed changes these drift silently. Cosmetic. |
| N7 | `docs/technical-lead/sprint/STATUS.md` | The candidate's local evidence (133 run, 131 pass with the known flake) agrees with mine (133 of 133, flake not reproduced in three runs). |

## What remains unproven

Nothing has been ordered with this panel: no synthetic order of PerformanceBaseline has been sent to Alderley, so the 288-character `testPanel`, the 65 codes as one order, and the vendor's acceptance of ApoB, zinc and copper on an SST tube are unproven at the vendor. No results callback carrying APOB, ZN or CU has been received from Alderley; the mapping is proven only against the seed and inline fixtures. No managed runtime, phone journey or production wiring of `readLabOrderConfig` is evidenced here (LAB-07 N4 stands). Price 0 is a placeholder, not a product fact. The order record's `panelName` is what the athlete will see for this panel; product naming is not approved by this review.

## TL disposition, 10 November 2026

| Finding | Disposition |
| --- | --- |
| F1 should fix | Fixed. `alderleyAdapter.defaultTestPanel` now reads the order catalogue (one source of panel codes) and returns null for an unknown name; the prototype handler answers 400 "Unknown panel." instead of sending another panel's codes. QA probe 3 updated to assert the fixed behaviour (new panel resolves to its own string, three legacy names unchanged, unknown and empty names null). The prototype route remains 503 for everyone under the CORE-06 classification; the fix removes the latent defect regardless. |
| N1 | Accepted as recorded. No persisted data in this copy uses the name-derived key. |
| N2 | Accepted. The demo seed's "Performance Baseline" panel name, code PB01 and price 249 are demo display values; the orderable panel is the catalogue entry. A later sweep aligns the seed's panel label with the catalogue name once pricing is decided. |
| N3 | Accepted. QA probe 1 now guards against a duplicate adapter row with a conflicting key; kept in the suite. |
| N4 to N7 | Noted, no change. |

Evidence after the fix: combined lab run 140 of 140 (the exact brief command, 15 files). Verdict stands: ACCEPT WITH CONDITIONS at local scope; the condition is met. Nothing has been ordered with the panel; no runtime acceptance.
