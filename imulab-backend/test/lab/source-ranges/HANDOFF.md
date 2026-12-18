# LAB-02 source-range preservation — bounded review candidate

30 September 2026. Implements only `LAB_02_SOURCE_RANGE_RELEASE.md`, not whole
LAB-02 or a new clinical/performance policy.

## Base and changes

- Branch: `codex/sprint-lab-source-ranges`, worktree7218.
- Initial runtime candidate base: `a54a259ce3334f348afba6411326ffe5b2b444be`.
- Preserved `codex/sprint-bloods` at `87bc1971a580f2c092cc344019cb8ac0458f167b`
  and `codex/sprint-lab-error-redaction` at `7894399039f9f14ccbcd1e9798c5b72de42025aa`.
- Only runtime change: `src/lab/markerCatalog.mjs`. The compatibility export
  `applyImulabDisplayRanges` returns its input unchanged. It no longer supplies
  reference/performance ranges, converts values, or recalculates statuses.
- Removed the unused hard-coded `PERFORMANCE_RANGES` catalogue and its clinical
  claims. Repository search found no other consumer of that export. Existing
  helper callers are `src/lab/adapters/alderley.mjs` and `src/lab/mapToPanel.mjs`;
  both remain untouched. Marker definitions, aliases and display names are
  unchanged. No consumer outside those existing parse/projection paths was found.
- TL's appended bounded reconciliation additionally permits only the existing
  ferritin35/flagL check in `src/lab/check.mjs`. The follow-up from
  `d2ec10142e937ea92c1fd68a30b784d71851221a` changes its expected status to `low`
  and adds exact source-range/no-invented-optimal-range assertions. All other
  checks and the reviewed runtime remain unchanged.

## Synthetic runtime evidence

`source-ranges.test.mjs` uses the actual Alderley parser, `createCanonicalOrder`,
`upsertCanonicalResults`, JSON store/reload and panel projection functions. Every
incoming accession is pre-registered locally, without outbound adapter calls.
The intentionally contradictory synthetic ranges/flags are not clinical targets.

The 16 tests cover vitamin D, folate and ferritin; alternate units, missing
ranges/unit/flag, numeric zero, error/qualitative/bounded nonnumeric results and
an unaffected bicarbonate control. They assert exact source range text, raw and
numeric values, units and existing pre-overlay statuses throughout parse, store,
reload and projection. No new optimal range is invented. Frozen inputs prove no
mutation. All existing catalogue aliases and display-name resolution are checked.

Historical synthetic stored rows retain their existing reference/optimal ranges,
statuses and unversioned interpretation fields. Repeated reads through all panel
helpers leave in-memory snapshots and disk bytes unchanged. No historical source
recovery or retroactive migration is claimed.

Each runtime test uses and removes a disposable temporary store. Fetch/WebSocket,
HTTP/HTTPS clients, TCP/socket connect, TLS and UDP creation are blocked with zero
attempts asserted. No credentials, real patient data or vendor traffic are used.

## Commands and outcomes

Node `v24.13.0`; commands from `imulab-backend`:

| Command | Outcome |
| --- | --- |
| `node --test test/lab/source-ranges/*.test.mjs` before runtime edit | 2 controls pass; 14 cases reproduce the old overwrite |
| Same focused command after edit | 16/16 pass |
| `node --test test/lab/*.test.mjs` | 41/41 pass |
| `node --test test/lab/order-errors/*.test.mjs` | 15/15 pass; approved loopback-listener permission, outbound blocked |
| `npm run check` on initial candidate | FAIL at existing `src/lab/check.mjs:89`; resolved by the bounded reconciliation below |
| `npm run test:core` | 16/16 pass, run separately because the check pipeline stopped first |
| `node --check src/lab/markerCatalog.mjs` | Pass |
| `node --check test/lab/source-ranges/source-ranges.test.mjs` | Pass |
| `npm run check` after TL-authorized assertion reconciliation | PASS, exit 0: syntax stages, lab adapter/canonical checks and chained CORE tests 16/16 |

Existing LAB/backend checks were each run once after the correction. No unrelated
broad suites or previous audits were repeated. The aborted legacy lab check's
temporary `imulab-lab-check-53133.json` was removed; disposable test stores clean
themselves up, including during the pre-fix failures.

**Resolved check conflict:** TL reviewed the runtime candidate and reported eight
independent passing cases on its exact runtime blob, then explicitly released the
assertion reconciliation. For the unchanged result `"35"`, unit `"µg/L"`, flag
`"L"`, reference range `"30 - 400"`, the check now requires status `"low"`, exact
`referenceRange === "30 - 400"` and `optimalRange === undefined`. This follows
the existing flag mapping; it introduces no clinical rule. The aggregate
`npm run check` was rerun exactly once and passed in full. No source-range tests
or audits were repeated. The successful lab check performed its normal temporary
store cleanup. This follow-up edits only `src/lab/check.mjs` and this handoff.

From the repository root, `git diff --check` and
`node docs/technical-lead/sprint/check-ownership.mjs --owner LAB --base a54a259ce3334f348afba6411326ffe5b2b444be`
passed for the initial runtime candidate. The follow-up adds only the explicitly
released `src/lab/check.mjs` assertions and this handoff update.

## Holds and limitations

This removes one overwrite; it does not approve any clinical reference range,
performance target, unit conversion, demographic inference or vendor dictionary.
Existing adapter N/normal-to-legacy-`optimal` mapping, missing-flag fallback,
raw-flag persistence, AB12/B12 identity and nonnumeric DTO zero placeholders
remain unchanged and open. The tests explicitly distinguish nonnumeric raw values
and `numeric:false` from the inherited display-zero placeholder.

Historical `optimalRange`/interpretation values are not approved or recovered by
retaining them. No authenticated ingress, complete lab lifecycle, trusted-patient
matching, shared contract, database schema, client, network or credential change
is included. Whole LAB-02, other LAB gates, CORE-05/06, vendor and staging holds
remain. This is a candidate for independent TL verification, with no main merge,
external message/action, deployment or release.
