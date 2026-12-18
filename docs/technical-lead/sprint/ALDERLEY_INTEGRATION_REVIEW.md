# Alderley integration documentation reconciliation

30 September 2026. User confirms Alderley is requesting integration documentation
and directs TL to use the existing supplied documents. TL located and read the
originals in Downloads: IT-INT-001 v1.0 dated 16 June 2026 (12 pages), and
IT-INT-002 Imulab v1.1 dated 9 June 2026 (6 pages). Exact SHA-256 values are in
evidence/alderley-integration-pack/manifest.json. The master was read in full by
extraction and its API pages 6–10 visually checked. Intake tables/pages 4–6 were
visually checked; the source form has no selected answers or named contact.
These are vendor-authored documents; earlier statements that only prototype
code was available are now superseded. They do not establish customer-specific
configuration, current endpoint acceptance or a contracted catalogue.

## Deliverable and disposition

The six-page Word pack and allowlisted ZIP are in
../lab-integration/alderley/. They contain proposed API/JSON intake selections,
order/status/result mapping, seven numbered supplier clarification groups,
three synthetic JSON files, and a joint test/activation sequence. No original
confidential source is redistributed. No secret, real patient data, private
project identifier, unreviewed Bearer/HMAC claim or executable submission command
is included. The three displayed JSON blocks exactly match the downloads.
All six final rendered pages were visually inspected. The document's defaults
were corrected to remove the title border and use a legible monospace code font.

**READY for the user to share for technical mapping; NOT an operational API
release or approved vendor fixture suite.** No communication to Alderley was
sent. The user asked for documentation, not vendor messages or live calls.
No source contract, runtime, clinical interpretation, paid scope or release gate
changes. The source intake remains untouched; proposed answers are in the pack.
Named integration contact/email remains to be supplied at handover, not guessed.

## Source findings and technical gaps

| Finding | Source and consequence |
|---|---|
| JSON API is a documented integration option | Master p4 recommends API; pp6–9 contain JSON order/status/results; intake p4/5 offers API JSON. Choose this for the proposed initial mapping. LAB-11 is still conditional; do not mark N/A without written vendor agreement. |
| Unique order sampleID; success201 | Master p6. Confirm identifier issuer/namespace and duplicate/ambiguous-timeout reconciliation. Never resend as a new sample simply because an acknowledgement was lost. |
| Source field case varies by message | Orders use sampleID/Gender/DOB/sampleTaken; callbacks use sampleid/labreceivetime; results use sampleID/patientDetails/biomarkerResults. The pack preserves this exactly. |
| Callback meaning conflicts | Master p7 limits status to electronic-order receipt; intake p5 calls it physical sample arrival. No UI may claim physical arrival from this signal without confirmation. |
| Outbound format lists conflict | Master p4 omits JSON outbound despite p8 example; intake p5 offers CSV output while master p4/12 says no CSV outbound. Request explicit JSON configuration confirmation; do not infer CSV/HL7 requirements. |
| GET is not proven result recovery | Master pp9–10 uses barcode and records; supplied example contains order/status metadata, not biomarkerResults. Confirm full result recovery path and schema. |
| Time-zone authority absent | Status/result examples have no offset; order example uses Z. Preserve raw precision; do not infer Europe/London, UTC or DST. |
| Event/revision/report-state/observation identity absent | Master JSON example provides none. status.id is expressly a tracker that may be ignored, not a correction or replay identity. Need approved revision ordering, observation continuity and partial/final/corrected semantics. |
| Patient optionality and reference context require clarification | Master p6 order fields mandatory; p8 result wording permits optional patient details; p9 ranges depend on age/gender. No fabricated DOB/sex defaults or name/DOB-only linkage. |
| Source values/ranges/flags must survive | Master pp8–9 gives string result, unit, interpretation and interpretationRule, including alphabetic error codes. Obtain referenced Error Codes document, exact flag dictionary and analyte/method/unit catalogue. No normal=performance-optimal equivalence. |
| Transport and secure delivery undefined | No reviewed auth/signature, callback ACK/retry, rate/size/compression, sandbox endpoint or credentials supplied. Confirm these; credentials via secure mechanism only. |

At the pack review, the Alderley adapter remained a prototype: placeholder webhook credentials
could fail open; AB12/B12 shared a key; applyImulabDisplayRanges overwrote source
interpretation; demographic defaults and permissive identity matching are not
accepted target behavior. The pack describes frozen requirements, not a claim
that these runtime deficiencies are fixed. No new independent defect ticket is
needed because LAB-02/04/05 and ordering LAB-06 already own the corrections.

Subsequent 30 September correction: source d2ec101/7d3ae41 is accepted through
integration5f0d12c. The unapproved backend range/status overwrite is removed, with
8 independent checks and18 integrated LAB tests passing. Other named deficiencies
and vendor/clinical gates remain. See LAB_02_SOURCE_RANGE_REVIEW.md; this partial
correction does not release the receiver or promote the pack to an operational API.

## Execution and acceptance path

Immediate eligible work is source mapping and supplier clarification. LAB-03's
18 scenarios/25 snapshots and frozen fixtures remain accepted only as specifications;
these three new wire examples are not promoted to vendor-approved runtime fixtures.

- LAB-02: source fidelity, distinct analyte/unit mapping and approved separate
  performance interpretation. Vendor catalogue and clinical approval still missing.
- LAB-04: service-authenticated ingress and trusted association; depends on full
  CORE-03, accepted CORE-04, CORE-06, LAB-03 and applicable TL-03 evidence.
- LAB-05: revision-aware persistence; depends on CORE-04, LAB-02 and LAB-03.
- Actual staging must pass managed CORE-05 then CORE-06 and the relevant deployment
  gates. CORE-03's newly accepted transport slice does not satisfy its whole ticket.
- An automated order/acknowledgement round trip additionally needs LAB-06's recorded
  prerequisites and a bounded vendor-test release. A pre-registered synthetic
  accession may support the ingestion checkpoint without accepting paid ordering.
- Athlete display/reviewer/plan/coach proof retains the dependencies in
  ATHLETE_JOURNEY_MILESTONE.md; dummy delivery is not live clinical integration.

First joint service demonstration: approved synthetic source message -> accepted
service verifier -> exact registered accession -> persisted original result ->
correct authorized athlete, plus denial/quarantine and replay controls. Before
transmission TL issues an exact HTTPS connection sheet and agreed test window.
The source route shapes /integrations/alderley/webhooks/results and /status are
planning information only; no usable base URL is issued. Supabase is not the
lab receiver. Corrections additionally require old/new vendor examples and history
proof; no source revision order can be manufactured from timestamps or payload hashes.

LAB's bounded read-only specialist review started at 11:15:19 UTC and failed on
usage after 75.428 seconds without returning findings. TL completed the source
comparison directly, with no repeated dispatch or acceptance attributed to LAB.
No new infrastructure or service purchase. Lab integration charges remain unknown.
