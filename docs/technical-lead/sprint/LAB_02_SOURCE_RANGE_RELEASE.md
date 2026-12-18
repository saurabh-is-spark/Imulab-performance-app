# LAB-02 bounded source-range preservation release

30 September 2026. TL releases one independent correction from integration8dd2ca7:
stop the prototype's unapproved display-range overlay from overwriting lab results.
This is not full LAB-02 acceptance or a release of LAB-04/05/06. No new clinical
target, conversion, analyte identity, interpretation dictionary or vendor behavior
is approved. Retaining supplied data does not depend on selecting clinical targets;
new performance interpretation still requires TL-03 approval and version/context.

Use the registered LAB task/worktree7218. Confirm clean state, preserve completed
codex/sprint-lab-error-redaction7894399 and prior bloods branch87bc197, and create
codex/sprint-lab-source-ranges from the integration commit containing this release.

## Exact scope

Permitted runtime file: imulab-backend/src/lab/markerCatalog.mjs only. Tests and
handoff: imulab-backend/test/lab/source-ranges/ only. Other files are read-only.
Do not change router, DTO/types, database/schema/upsert, adapter mapping, client,
dependencies, credentials, managed services or frozen artifacts. No outbound calls.

The existing applyImulabDisplayRanges compatibility export is called during both
Alderley parsing and panel projection. Disable its unapproved substitutions:
preserve the caller's referenceRange, unit/value fields and status without adding
a performance range or recalculating a status. Do not infer units, demographics or
approval from the marker key. Remove the unused hard-coded range catalogue if it
has no other consumers; do not repurpose it as approved evidence. Keep identity/
display-name resolution unchanged. Report any consumer outside this scope to TL.

Do not retrospectively rewrite stored observations or silently claim previously
overwritten data was recovered. Existing stored optimalRange and interpretation
fields remain historical prototype data until the separately reviewed migration/
versioned contract work. N/normal-to-legacy-optimal mapping, raw flag persistence,
AB12/B12 identity and nonnumeric legacy DTO limitations remain explicitly open.

## Acceptance

Write and run synthetic tests against actual adapter -> existing store -> reload
-> panel projection. Cover vitamin D, folate and ferritin with lab ranges/statuses
which contradict the old hard-coded targets, alternate source units, missing
ranges, nonnumeric values and an unaffected control. Assert exact source range,
raw value, unit and the existing pre-overlay status persist; no new optimalRange
is invented, input objects are not mutated, and no unit conversion occurs. Use
disposable stores, pre-registered synthetic accessions and block network transport.
Also prove existing stored values are not rewritten by reads. These tests do not
establish authenticated ingress or approved clinical semantics.

Implement and submit one scoped commit with actual commands/results, test-data
cleanup and limitations. Run existing LAB tests and backend check once; do not
weaken their assertions. If an existing check enshrines overwritten source values,
report the exact conflict for TL rather than editing outside scope. Whole LAB-02
and all managed identity, security, vendor and phone gates remain open.

Use the existing specialist workflow; Symphony is not required for this slice.
TL will independently reproduce the old defect and test the exact candidate before
integration. No main merge, production, real data, vendor action or external message.

## Bounded check reconciliation — 30 September

Candidate d2ec101 removed the overwrite as released; TL independently passed8
cases on the identical runtime blob. The existing backend check at
src/lab/check.mjs:89 expects ferritin35/flagL to become borderline. That assertion
enshrines the removed overlay. TL additionally permits LAB to edit only that
assertion to require the existing source-derived low status, and add exact
source-range/no-invented-optimalRange assertions for that same fixture. No other
fixture, status dictionary or clinical rule may change. Update the scoped handoff
and rerun npm run check. This is test alignment with the released correction,
not an exception to source fidelity or permission to weaken a failing test.
