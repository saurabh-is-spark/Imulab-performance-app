# LAB source-range preservation — TL acceptance

30 September 2026. **ACCEPTED: removal of the unapproved backend range/status
overwrite only. Whole LAB-02 remains OPEN.**

Release a54a259ce3334f348afba6411326ffe5b2b444be; precise test reconciliation
2efc831. LAB source d2ec10142e937ea92c1fd68a30b784d71851221a and follow-up
7d3ae41aee92a5cdc0908f7b7b3cb19f9a0b8e7c were reviewed and integrated unchanged
as8599bab and **5f0d12ccc780c07a96679851220d08b342b2a3b7** respectively.
Only markerCatalog.mjs, the released lab/check.mjs assertions and the scoped
test/handoff directory changed. LAB ownership gate passed; prior branches remain.

## Result

The existing compatibility helper now returns its input unchanged. The unused
hard-coded vitamin D, folate and ferritin range catalogue and its clinical claims
are removed. Existing parser and panel-projection callers remain unchanged, as do
analyte definitions, aliases, source interpretation mapping and public DTO shape.

Newly processed synthetic results retain supplied range text, raw value, unit and
existing pre-overlay status through actual parsing, legacy JSON storage, reload
and panel projection. No performance range is invented and no unit conversion or
demographic interpretation is applied. Existing stored fields are not rewritten
by reads; old overwritten ranges are not recovered or retrospectively approved.

This bounded suppression requires no new clinical target selection. Clinical
approval remains required before adding versioned performance interpretations.
The supplied Alderley documentation supports preserving source values/ranges/flags;
this test suite is synthetic and does not establish a verified vendor contract.

## Evidence

TL wrote checks/lab-source-ranges.mjs independently of the owner tests. The same
eight cases ran against the baseline and a temporary archive of the release base
with the candidate runtime blob. The tested SHA-256 matches the committed and
integrated source. All other runtime blobs remain identical to the release base,
apart from the explicitly reconciled lab/check.mjs assertions.

| Check | Outcome |
|---|---|
| Independent baseline | 1 unaffected control pass;7 failures reproduce overwrites |
| Independent immutable candidate | 8/8 pass; temporary store/archive removed |
| TL integrated source-range suite plus configured-auth/nonnumeric persistence regressions | 18/18 pass |
| TL integrated npm run check | Pass: syntax, adapter/canonical check and16 CORE tests |
| Owner focused suite | 16/16 pass; included in TL's18 above |
| Owner existing LAB and order-error suites | 41/41 and15/15 reported pass in committed handoff |

An initial backend assertion expected ferritin35/flagL to become borderline. TL
explicitly released correction of that single expectation to low, plus exact
source-range/no-invented-target assertions. LAB made the correction, then TL
reviewed and reran the aggregate check. The source input and other checks remain
unchanged; no failing gate was waived. Evidence is in evidence/lab-source-ranges/.

## Remaining gates and execution

Legacy normal-to-optimal labels, missing-flag fallback, raw flag persistence,
AB12/B12 identity, approved units and the nonnumeric DTO placeholder remain open.
Historical prototype targets are not clinical approval. No complete athlete UI,
authenticated ingress, transaction/revision lifecycle, live Alderley delivery or
physical-phone demonstration is accepted by this change. LAB-04/05/06, CORE-05
managed proof and CORE-06/07/FE-02 retain their recorded prerequisites. Canonical
security stays13 pass/A45 fail/300 blocked, with no waiver.

LAB completed the implementation turn in202.482 seconds and the exact check
follow-up in51.021 seconds. These are elapsed durations, not billable hours or
task-attributable credits. Symphony did not dispatch this work; no cloud service,
vendor call, real data, purchase, reset or model change occurred. TL remains sole
integration/Done authority. Main and production remain untouched.
