# First-wave integration review

Technical Lead review, 18 September 2026. Target: `codex/sprint-integration`. No merge to main, production enablement, live vendor action or dependent runtime dispatch.

## Acceptance decisions

| Ticket | Decision | Owner commit / integration evidence | Acceptance boundary |
|---|---|---|---|
| FE-01 | **ACCEPTED** | `77306f81024c8a8e8e3ddb58d4ee166b4d2ab2dc`; merge `035e0ba`; independent QA `c1093d7` on `db4b487` | All 11 conditional-hook errors removed; owner 8 synthetic React checks cover shown/hidden and reduced motion; independent lint/ownership review passed. Native rendering remains a release check. |
| CORE-01 | **ACCEPTED** | `67e4436869e6326593d5ccbb8a56b7648ae155da`; merge `084157c`; TL shared patch `176cdb2` | Safe allowlisted users, lookup/list enumeration denied, partner roster denied before store access, safe client projections. Trusted policy remains CORE-05/06. |
| CORE-02 | **ACCEPTED** | Same CORE commit and TL shared patch | Explicit demo, guarded seeding, validation before runtime imports, strict provider/build config and no auth mock fallback. Production deliberately cannot start. No live identity/store selection claimed. |
| COACH-01 | **ACCEPTED** | `8b4171495cb8a888c5d0e8c73866ae7e1141126b`; merge `6d6d8bb` | Local initials, no email avatar request, empty roster/tasks truthful, missing TrendPoint fixed. Synthetic UI checks pass. |
| COACH-02 fixture/spec work | **ACCEPTED for that scope** | Same COACH commit; 70 read expectations, 25 mutations, 5 revoke/cache steps | Descriptive fixtures only. Final shared interfaces and COACH-03 runtime remain gated. |
| WEAR-01 | **ACCEPTED** | `ef43be028b62d0f4f9f556dc2f394f2266ae0815`; merge `861de0f`; TL shared patch `ac5c491` | Garmin unavailable, arbitrary codes/callbacks/fetch rejected, stale metrics suppressed, provider flags cannot lift hold, HTTP/hybrid failures preserved. 11 owner tests plus shared checks pass. |
| COM-01 | **ACCEPTED** | `aea2f4091c701d2496445f5c2bded2767da27357`; merge `781b301`; TL suppression `ac5c491` | Wrong magnesium/EPA-DHA and all unapproved automatic/fallback product mappings removed. Six integrated tests cover 90 abnormal-marker cases; historical ESN identity/retest behavior preserved. |
| LAB-01 | **ACCEPTED** | `da88614f7ba47abf7c8cf5bd532abfba2ed4c677`; merge `35345b5` | UI/PDF honest unreviewed status, no invented clinician/comment, duplicate markerRangeOptimal/hba1c fixed. |
| LAB-03 synthetic fixtures | **ACCEPTED for that scope** | Same LAB commit; combined LAB suite 41/41 | Eighteen scenarios specify persistence/quarantine expectations; this does not prove secure live ingress or a transactional store. |
| EXP-01 draft package | **ACCEPTED for fixture/spec scope** | `453c0426796c242c8ce11ca4d99d9525e9596502`, corrected by `26c3c0791e7f633d33f9bfa250f709a707b66472`; merges `ed91dcd` and `0902da1` | All 14 entities, generic expert identity, rights/version/privacy/DST/booking cases. Owner corrected payment uncertainty, symmetric buffers and uncertain capacity; 70/70 checks and strict typecheck pass. Full final-interface acceptance remains TL-02/TL-03-gated. |

No accepted first-wave ticket is being failed for another owner's pre-existing error. LAB's two duplicate-property errors and COACH's missing type are now resolved on integration. QA's db4b487 evidence is retained as historical evidence; it does not prove later commits or imply a passing security suite.

## TL-owned shared changes

`176cdb2` closes the roster, separates public SessionUser from stored credentials, normalizes safe HTTP projections, validates demo/live provider and HTTPS-origin configuration before construction/Metro rewriting, enforces production EAS configuration and removes authentication fallback. Backend production stays disabled until its prerequisites and release gate are met.

`ac5c491` enforces Garmin's unavailable state across mock/HTTP/hybrid/direct-cycle paths, suppresses old Garmin metrics/admin rows/success claims, and prevents lifecycle mutation or fallback. It applies COMMERCE's approved-for-suppression patch centrally: empty automatic product stacks with unavailable rationale, no wrong product/dose mapping, no generic abnormal-marker fallback. Approved catalogue fixtures remain empty.

All immutable domain commits passed the canonical ownership gate. Shared patches passed as TL; seven accepted document hashes and all 186 original ownership assignments remain intact. Merges were conflict-free. No uncommitted specialist work was copied.

## Verification and limits

At `ed91dcd`, 153 combined domain/shared regression checks passed, plus backend syntax/canonical checks, COACH fixtures/UI checks, full client typecheck and focused strict contract typechecks. EXP's follow-up at `0902da1` passed 70/70 expert/mental checks (five more than the initial package). Exact final combined commands/results are in the accompanying integration evidence.

Full direct ESLint has zero errors and 17 tracked-source warnings; this local checkout also reports one generated `.expo/types/router.d.ts` warning (18 total). Expo's narrower lint command is not the full source inventory. QA owns classification and tracking; warnings do not negate the hook fix. Existing hook-dependency warnings need their own owner review, not blind auto-fixes.

Production, trusted authentication/resource policy, durable repositories, live lab/vendor contracts and device/staging release checks remain unaccepted. QA security failures must stay visible until CORE-05/06 and the dependent grant/export/AI work pass real tests. Draft fixture consistency is not runtime or concurrency proof.

Specific carried-forward limits: LAB PDF aggregate/history projection needs authorization-safe server input; onboarding still mentions Garmin although connection is rejected; native tab-bar/PDF/device behavior is unverified. Assign these to the appropriate downstream owner gates, not to unrelated first-wave fixes.

## Contract and dispatch state

TL-01: local inventory complete; existing external estate and accountable owners unverified. TL-03: vendor/content register updated; inputs unavailable and affected capabilities held. TL-02: draft.2 reconciles technical differences and includes 82 unique desired expectations; **NOT FROZEN** pending actual identity/store decisions and fresh owner acknowledgement.

See `CONTRACT_REVIEW_LOG.md` for exact decision ownership and `WAVE_2_GATES.md` for ticket dependencies. FE-02 remains blocked until CORE-07. No COMMERCE or EXPERIENCE runtime ticket unlocks from a draft contract or fixture acceptance.

## Final exact-commit verification

Tested clean integration `1862e369d502e4b583e93f5d774c70dc968d60f1`, including QA compatibility commit `facecfb` and historical FE-01 evidence `c1093d7`. Combined domain/shared regressions: **158/158 pass**. QA contract checks: **22/22 pass**. Full client type, both lint lanes, 42 backend syntax checks and backend canonical/CORE checks pass. COACH UI/fixtures and focused strict mental/expert/commerce typechecks pass.

QA security remains **FAIL**: 55 of 58 runnable test assertions fail; 300 matrix cases await the real session/policy adapter. Some failing assertions concern final denial semantics on deliberately held routes; others expose unresolved resource-access/AI paths. They are not waived or reclassified as first-wave success. Production remains disabled. Exact commands, clean commit, counts and logs are retained under `evidence/first-wave/`.

The final records commit only changes TL documentation/evidence after this tested source snapshot. Owners were notified of scoped acceptance and asked to review draft.2 at `b93b28f`; no runtime ticket was dispatched.

## QA-02-C archival evidence acceptance — 21 September 2026

Evidence-only source `44756667c8843404b794806b03ef168e9e98bfea` is ACCEPTED and merged at `c7c4b50f7a0afd83e22f6580ca9408440ad7a567`, from integration base `7d0e73f40cde5f038808912e54b1b7631f92b1ad`. Its sole added file is `docs/release/evidence/qa02c-interim-policy.json`; parent/tested source `a00249438419d794dc2f8263dfc249fe33af369c` was already reviewed and integrated at `4e0c5ea`.

The QA ownership check from `a0c4e29` to `4475666` passes all ten source/evidence paths with no denied or TL-review paths. TL compared all 55 classified assertion IDs, categories, observed statuses and effects against both historical and integrated classification records: exact match. Counts remain 25/25 contract checks, 13/58 security passes, the exact A45 failures, C10 passing interim assertions, and 54 runnable/300 blocked matrix cases. No skips, todos or waivers were introduced. All four referenced raw-log SHA-256 hashes matched available logs. Lint evidence retains 17 source warnings; its lack of the integration checkout's generated Expo warning is explicitly qualified.

Source identity is precise: backend executable runtime sources match `cffbb76`; the expert fixture test differs, and no whole-checkout identity is claimed. The archival evidence's pending-review wording records its creation time; this acceptance supersedes that state without editing historical QA evidence. Seven baseline document hashes remain intact. The merge adds only evidence, so previously accepted application results remain applicable without rerunning runtime tests. QA-02/security remain NOT PASSED; TL-02 remains NOT FROZEN. Main, production, runtime dispatch, ownership and all remaining dependency gates are unchanged.

## Contract freeze and further preparation — 21 September 2026

TL-02 1.0.0 is FROZEN at 8b85aeac9c4516fd1c5d944c69f2667056fc67fb. User-directed no-verified-estate planning closed D-01; CORE acknowledged exact selected binding ff86b14, closing D-02/03 and the remaining owner-review gate. The 117 domain expectations are unchanged apart from publication metadata. The normalizer and 25 QA contracts pass; no runtime policy proof is inferred.

Symphony 650ec02 is accepted only as disabled preparation at 66dfebf: seven files, six narrow new TL path assignments, 57 passing local tests and advisory offline preflight. Main and application trees remain unchanged from fc02b47. Exact current dispatch is in TL-02_FREEZE_NOTICE.md: CORE-04 first, named fixture/interface work only for other owners, and all remaining acceptance/vendor/FE-02 holds retained. Security remains 45 failing assertions and 300 blocked cases, no waiver.

## Frozen Wave-2 preparation acceptance — 21 September 2026

All six released preparation submissions are ACCEPTED and integrated through 07d7da0037f8026e261578448d3bcc2038522228. WAVE_2_PREPARATION_REVIEW.md records exact LAB/QA/COMMERCE/EXPERIENCE/WEAR/COACH commits, semantic review, corrections and remaining dependencies. This is specification/interface acceptance only. CORE-04 is active and unaccepted; no new runtime dispatch is issued.

The final clean integration passes 290 domain/shared tests. QA contract/scaffold checks pass 33; security stays 13 pass/45 fail/300 blocked, with all 55 classified records unchanged and C10 fixture corrections retained. Full client typecheck, focused strict types, full lint (0 errors, 17 source warnings plus 1 generated warning) and backend checks pass. Evidence records each exact tested commit and verifies relevant source identity after subsequent fixture-only merges. Seven normative and seven authoritative baseline hashes and all 186 original ownership assignments remain unchanged. Main stays a6f4acf; production and live Symphony remain disabled.

Two review corrections were completed by the respective owners before integration: WEAR clarified the ten-minute synthetic intent lifetime, and COACH replaced a read-only positive control with an actual plans.send specification for its send-denial case. LAB's later acceptance notice was delivered; five other acceptance notices remain pending after automatic approval review hit a usage limit. The initial freeze/downstream notice had already been delivered to all owners, and the completed heartbeat remains paused.

Later update: all remaining preparation notices were successfully delivered through the same approved tool after review availability recovered. CORE-04 candidate 02c1856 then passed 22/22 independent real-PostgreSQL tests, but additional SQL probes proved three blockers: malformed JSON identity/revision acceptance, incomplete lab event deduplication identity, and incompatible single-allocation reservation storage. CORE_04_REVIEW.md records NEEDS FIX and the delivered corrective dispatch. Candidate SQL and the shared dependency patch are not integrated; CORE-05/06 remain held. No user product decision or new vendor access is required for these local fixes.
