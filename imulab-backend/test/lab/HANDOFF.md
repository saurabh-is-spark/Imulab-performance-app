# LAB-01 / LAB-03 handoff

Branch: `codex/sprint-bloods`; application baseline verified at `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`. Work is limited to these two authorized tickets. Reference ownership/backlog/sprint documents and the TL-02 draft were read from the original checkout; none were edited.

## Current dispatch — LAB-03 frozen alignment, 21 September 2026

The clean owner branch was fast-forwarded from `655dbe856866a7bca38a386071a8b984c2c3ee1b` to the explicitly dispatched integration baseline `ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d`. This includes frozen TL-02 **1.0.0** at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The earlier draft acknowledgements and local full-client failures below are historical records, not the current freeze/build status.

**Frozen semantics acknowledged; fixture alignment complete, runtime adapter execution still blocked.** D-01/D-02/D-03 and the Supabase Auth/PostgreSQL/pg/Node selection are settled by TL/CORE. There is no new domain semantic disagreement. The local assertion helper is not signature-compatible with the selected `reset/issueCredential/request/barrier/release/inspect/dispose` adapter; `FROZEN_ADAPTER_MAPPING.md` now records the required bridge, including explicit case setup/clock, service credentials, restricted receipt projection and unconditional disposal. It does not implement that runtime bridge.

Changed files for this dispatch, all LAB-owned:

- `fixtures/lab-events.mjs`: pin contract/freeze/dispatch versions, distinguish local and canonical fixture schemas, retain synthetic/vendor-unapproved status and explicit `BLOCKED_DRIVER_BINDING`.
- `frozen-alignment.test.mjs`: seven specification checks for artifact hashes, unchanged local expectations, canonical normalization and blood/selector/export compatibility.
- `FROZEN_ADAPTER_MAPPING.md`: exact selected-adapter mapping and remaining service transport, SQL schema, identity/revision and publication proof requirements.
- `README.md` and this handoff: current scope, execution limits and evidence.

Verification: `node --test imulab-backend/test/lab/*.test.mjs` passes **41 backend tests** (34 existing plus 7 alignment checks), with zero failures/skips. All **117 canonical specifications** normalize; their application-policy execution remains `NOT_RUN`. All frozen artifact hashes match. All **18 LAB scenarios / 25 delivery expectations** retain SHA-256 `392b1c24eb53609436da358f2946a27366a7ea7eb34f56766f1fea79be345f22`. `git diff --check` and the LAB ownership gate against `ce3fffd` pass. Client files are unchanged in this dispatch; frontend/native/runtime database tests are not new evidence from this alignment.

Remaining dependencies are implementation and acceptance gates, not unfrozen technical choices: accepted CORE-04/05/06 and the exact backlog prerequisites, reviewed service transport/vendor comparator/ACK/order/correction/HL7 examples, and reviewer/clinical authority for the corresponding tickets. LAB-02 approval and LAB-04/LAB-05 runtime dependencies remain unsatisfied. No shared edits, SQL implementation/migration, live ingress/order/review persistence, vendor effects, deployment or production change is included.

## Acceptance and changed files

- LAB-01: `imulab-client/app/(protected)/(client)/panel/[id].tsx` removes the generated commentary builder, linked-coach lookup, invented reviewer/photo and doctor-comments modal. The screen always says `Unreviewed` because the existing Panel contract contains no authenticated publication. Removes the duplicate `markerRangeOptimal` key and its unused import.
- LAB-01: `imulab-client/features/reviews/reviewPresentation.ts` supplies identical status/copy to the screen and PDF. `imulab-client/lib/panelPdf.ts` removes the arbitrary commentary parameter and prints the unreviewed notice for every supported export scope. Real publication is deferred to LAB-07/LAB-08; supplied profile/comment fields cannot act as proof of review.
- LAB-01: `imulab-client/lib/markerSystems.ts` removes the duplicate `hba1c` key while retaining its blood-sugar grouping.
- LAB-01 regression coverage: `imulab-client/test/lab/{review-pdf.test,load-typescript}.mjs` and `fixtures/demo-panel.mjs`. Invented reviewer/comment examples exist only in explicitly named test fixtures; runtime code does not import them. Existing shared mock providers/startup are TL/CORE responsibilities and were not edited.
- LAB-03: `imulab-backend/test/lab/fixtures/lab-events.mjs` specifies 18 synthetic scenarios (25 deliveries) with complete per-delivery persistence and quarantine decisions. `verify-scenario.mjs` is the driver assertion for later real-ingress integration. `fixtures.test.mjs`, `nonnumeric-persistence.test.mjs`, `configured-auth.test.mjs` and `README.md` provide focused checks and explain their limits.

No shared-file edits are needed to consume LAB-01. TL/QA can register these test commands in the shared package/CI harness; no script/manifest changes have been applied here.

## Verification

- Local Node test command: `node --test imulab-backend/test/lab/*.test.mjs imulab-client/test/lab/*.test.mjs`: **41 passed, 0 failed, 0 skipped**.
- Existing backend `npm run check`: passes, including adapter/canonical assertions.
- Changed client files and LAB test files: focused ESLint **passes with no errors or warnings**; full TypeScript check removes both LAB duplicate-key errors. `git diff --check` passes.
- Full client TypeScript still fails solely at the existing COACH-owned `app/(protected)/(partner)/clients/client-results.tsx:275` (`TrendPoint` missing).
- Full client ESLint still has the 11 existing ATHLETE-owned conditional-hook errors in `components/SlidingPillTabBar.tsx` and unrelated warnings. These are outside this branch's scope.
- PDF checks capture printer HTML; native rendering/sharing and device interaction are not verified. No live services are activated.

## TL-02 candidate response: conditional agreement only

Historical draft.1 review; the draft.2 acknowledgement below supersedes the reconciled points without approving a contract freeze.

Reviewed original-checkout `docs/technical-lead/sprint/CONTRACTS.md` version `0.1.0-draft.1` and blood/review/selector fixtures in `contract-fixtures.json`. Agree with the proposed direction, subject to the unresolved freeze decisions:

- Preserve existing opaque patient/client/order/sample IDs. External accessions are lab-scoped trusted links, never name/DOB or caller ownership assertions. Distinguish source revision from internal concurrency revision and retain original date precision.
- Preserve raw/source values, flags, ranges and units; separate approved performance interpretation. Use explicit unreviewed/published/stale/withdrawn review variants. Only assigned authenticated reviewers can publish to an exact panel revision; linked coaches are not automatically reviewers.
- Blood selectors intersect panel, analyte and versioned system membership; arrays union only within a dimension. Across grants, union actual authorized tuples without synthesizing cross-grant combinations. Export, history and AI need the same server projection boundary.
- Atomic business state, idempotency record, audit and outbox; compare-and-swap updates and unique keys; no network calls inside a transaction. Reserve external effects before dispatch and reconcile ambiguity.

Exact outstanding decisions before integration:

1. D-01/D-02/D-03 hosting, identity authority and transactional store selection, with an explicit frozen contract/driver version and ID-preserving migration.
2. Map legacy marker row IDs to `observationId`, including corrections and repeated observations of the same analyte with different method/specimen. These fixtures assume one observation per analyte in the synthetic sample; that is not a production uniqueness constraint.
3. Define event identity scope and fingerprints consistently with `(environment, service, operation, key)`, including collision quarantine, content-equivalent different event IDs and transactions that roll back midway. The fixture `(labId,eventId)` projection assumes a single isolated environment/integration/operation.
4. Resolve source revision/comparator rules from approved vendor examples; do not promote the fixture's integer ordering tokens into a vendor API. Confirm final-subset merge, correction-target and stale-event handling policies. The proposed stale decision retains an ignored event with no clinical mutation; TL must align that with the contract's reject/quarantine wording.
5. Define review selector behaviour for limited-marker exports: panel-wide narrative can mention excluded markers. LAB-01 exports no narrative; future LAB-08 requires a policy-safe rule, not client-side prose filtering. Correction must atomically invalidate an older publication and outbox work.

The current PDF also computes summary scores/history from its supplied full panels even when the marker table uses a narrower selection. TL/COACH must include those aggregates in server-authorized export projection work; LAB-01 does not change existing sharing policy or score calculation.

This is not freeze approval. No draft DTOs, repository interfaces, ingress/order/review persistence or migration registrations have been integrated.

## TL-02 draft.2 acknowledgement — 18 September 2026

Reviewed the immutable canonical documentation at `b93b28f74760fdd6e769cd0639b5a3f26472a170`: `CONTRACTS.md` version `0.1.0-draft.2`, `TL-02_RECONCILIATION.md`, `CONTRACT_REVIEW_LOG.md` and the relevant explicit inputs/expectations in `contract-review-cases.json`. TL reports LAB-01/LAB-03 commit `da88614` accepted and merged, with all 41 LAB checks passing centrally. This review changes only this owned handoff.

**LAB conditionally acknowledges draft.2. There is no remaining semantic disagreement on the four requested boundaries:**

| Boundary | Acknowledged decision | Difference from the current LAB fixtures/runtime |
|---|---|---|
| Observation selectors | Required panel, observation and analyte dimensions intersect; explicit system selection also intersects. Resolve a legacy row ID only within its exact panel. Preserve observation identity through a correction only when approved source mapping proves continuity; otherwise require a newly selected observation. Ambiguity requires reapproval, never expansion to every occurrence of an analyte. | LAB-03's synthetic one-observation-per-analyte cases preserve row IDs across corrections. That controlled fixture assumption is not a production identity/uniqueness rule. The future adapter must cover repeated analytes, method/specimen differences and corrections that create new identities. |
| Scoped event identity | Use `(environment, integrationId, labId, operation, externalEventId)`. Same identity with a different verified fingerprint quarantines without clinical mutation. Content-equivalent events with different IDs may add receipts but cannot duplicate observations, revisions or notifications. | Existing fixture event projections expose `(labId,eventId)` within one isolated synthetic environment/integration/operation. Bind the omitted scope explicitly in the future driver. Distinguish the event request fingerprint from proof of equivalent clinical content/source identity; an event-ID change alone is not a new result. |
| Stale receipts | Proven older input causes no clinical application and retains `ignored/stale_revision`; ambiguous ordering quarantines. Only an approved adapter comparator proves ordering. Receipt disposition does not choose the vendor HTTP acknowledgement. | The `stale-revision-arrives-after-final` expectation agrees with draft.2. Synthetic integer tokens remain test-only; the shared `lab-stale-receipt` case explicitly supplies a comparator outcome rather than ordering opaque source revisions. |
| Limited exports and derived fields | Expose panel narrative, scores or history only when every contributing input is authorized for the requested action; otherwise omit the entire affected field with an unavailable reason. Apply the same rule to PDF, AI and retained plan rationale. Do not filter prose on the client. | LAB-01 removes attributed narrative but leaves the previously recorded PDF aggregate limitation. CORE-06/LAB-08 must implement the authorized projection before that export path satisfies this policy. |

The explicit `authorized-exact-observation`, `legacy-ambiguous-marker-name`, `lab-stale-receipt`, `lab-event-collision` and `limited-export-panel-narrative` cases express the intended boundaries. Their `BLOCKED_DRIVER_BINDING` labels are accurate; reading them is not execution evidence. The collision fixture's symbolic fingerprints must become verifier-produced values in the real driver, never caller-authoritative digests.

Before dependent runtime work, the agreed test adapter must bind these expectations to the selected identity/store and include: same event ID in different environments/integrations/operations; identical clinical content under a new event ID; correction with and without proven observation continuity; partial authorization suppressing narrative/aggregates; and a positive case where every input and the export action are authorized. These are integration coverage requirements, not new code implemented by this acknowledgement.

D-01/D-02/D-03, the selected-driver interface/input agreement and an immutable TL freeze/dispatch record remain required. Driver implementation and concurrency/restart proof follow freeze and gate runtime acceptance; they are not prerequisites that make freeze circular. Optional vendor inputs may remain unavailable during a provider-neutral freeze. Approved authentication, comparator/correction/ACK rules, HL7 requirements and clinical reviewer authority are still absent from the evidence reviewed here and continue to gate the corresponding runtime work. No live ingress, revision, order or review persistence is authorized by this acknowledgement.

## TL-03 evidence and unknowns

Available repository evidence is prototype code and self-authored examples: `imulab-backend/src/lab/adapters/alderley.mjs`, `src/lab/check.mjs`, and `imulab-backend/README.md`. These do not establish vendor approval. `imulab-client/docs/CLINICAL_OVERSIGHT_LEAN.md` explicitly describes draft internal product framing, not reviewer credentials or publication authority.

The original-checkout `docs/technical-lead/sprint/TL-03_VENDOR_REGISTER.md` entries V-01 and V-05 explicitly leave lab inputs and reviewer authority unavailable. No approved vendor spec/fixture location, verified HL7 requirement/version/transport, named clinical publisher/assignment evidence or approved correction/partial semantics was found. Those inputs remain with TL and the accountable lab/clinical owner. No vendor/person was contacted and no credentials were inspected or used for live calls.
