# COM-01 and SiS catalogue preparation

## Frozen-contract fixture follow-up — 21 September 2026

This owner branch has cleanly merged dispatch baseline `ce3fffd`, including frozen TL-02 `1.0.0` at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb` and accepted COM-01 suppression. The [COM-02/03 handoff](../../../imulab-backend/test/commerce/HANDOFF.md) records the newly dispatched fixture/spec preparation and its limits. Approved SiS/Nike and clinical mapping fixtures remain empty; no catalogue or checkout runtime is released. The original delivery and review records below remain historical evidence.

Baseline: `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`. Workstream: COMMERCE, branch `codex/sprint-commerce-sis`.

## Central acceptance update

TL has accepted COM-01 at commerce commit `aea2f40` plus central suppression `ac5c491`, reporting six integrated tests passing across 90 abnormal-marker cases. The central provider diff has been reviewed. This worktree has not merged that integration commit; the original local delivery/verification record below is retained for provenance. Do not reapply the patch to an already suppressed provider. The [draft.2 acknowledgement](integration/TL-02-DRAFT-2-ACK.md) records accepted entitlement semantics, remaining fixture details and unchanged runtime gates. Approved SiS/Nike and clinical mapping fixtures remain empty.

## Original local delivery status

The owned partner product screen no longer represents automatic biomarker/product mappings as approved or the ESN feed as live-ready. None of the eight COMMERCE-owned existing files defines a product recommendation rule. The unsafe rules are exclusively in TL-owned `services/providers/mockBackend.ts`.

`integration/mock-recommendation-suppression.patch` is a concrete **unapplied TL integration patch**. It removes every automatic product item from `buildAiPlanFromHistory`, including the unconditional protein item, and adds an explicit unavailable explanation to plan notes. Shared provider, database, contracts, router, package and layout files have not been edited. Until TL applies the patch, the application's mock generator still contains the unsafe rules. The fixture test applies the patch only to a disposable temporary copy.

## Product ID, rationale and dose audit

The following strings describe withdrawn prototype behavior, not approved product information or dosing guidance. Identity is taken from the existing ESN records in `lib/mockDb.ts`; no supplier input or clinical approval was supplied.

| Existing ID / identity | Automatic trigger and rationale in baseline | Rejected generated instruction | Disposition |
|---|---|---|---|
| `esn-p1` / ESN Designer Whey | Unconditional protein support, even with no markers | `20-30 g post-training or with breakfast` | Suppress unconditional item; no approval recorded |
| `esn-p2` / ESN Magnesium Bisglycinate Caps | Vitamin/ferritin/folate/B12/iron/thyroid/T3/T4/TSH; also generic abnormal-marker fallback; rationale incorrectly names EPA/DHA | Rationale: `2 g EPA/DHA daily`; frequency: `2 g daily with food` | Suppress both branches; never substitute a guessed magnesium or omega-3 dose/product |
| `esn-p3` / ESN Electrolytes Zero | Cholesterol/LDL/HDL/triglycerides/hsCRP/CRP/eGFR/creatinine/urea assigned hydration/recovery support | Rationale: `1 serving in 500-700 ml fluid around training`; frequency: `1 serving around training` | Suppress; abnormal markers do not establish approved suitability |
| `esn-p4` / ESN Ultrapure Creatine Monohydrate | CK/haemoglobin/RBC/testosterone/DHEA/AST/ALT/ALP/protein/globulin assigned performance support | `3-5 g daily` | Suppress; catalogue text alone is not clinical mapping approval |

The generic fallback depends on whether earlier markers have already populated a shared map; marker order can therefore alter its output. Suppression removes this path entirely. All low/high/borderline statuses, unknown markers, optimal panels, absent history and empty panels now produce no product items in the proposed patch.

Legacy catalogue IDs, descriptions, prices, subscription flags and seeded orders remain unchanged. These are historical/prototype records, not newly verified supplier claims. Existing stored/accepted plans and manual coach edits are not rewritten. TL/COACH must review previously generated drafts before reuse and prevent any legacy unapproved item being treated as clinically approved. Existing retest generation is preserved as a separate LAB/COACH concern; its regression check confirms compatibility, not clinical endorsement. Checkout/payment truthfulness remains COM-03 onward.

## Draft SiS / Nike × SiS contract

`catalogueContract.ts` is a domain-local proposal for TL-02/COM-02 review. It is not imported by a live provider and does not change the shared `Product` or `ProductOrder` DTO. Static types do not validate incoming records or grant approval.

| Contract element | Required integration rule |
|---|---|
| Supplier identity | Stable internal product ID plus supplier ID, supplier SKU, variant ID and catalogue revision. Never repurpose an `esn-p*` ID or relabel an old ESN order as SiS. |
| Supplier approval | Versioned evidence reference, approving actor, approval time and source record; resolve against trusted stored records. Caller-supplied strings or a boolean cannot establish approval. |
| Price | GBP integer minor units, source record, observation time and expiry. Validate nonnegative integer amounts and timestamps. Expired/missing supplier prices are unavailable; do not refresh timestamps on fallback values. A fresh server quote remains required before checkout. |
| Availability | Supplier-reported stock state and observation time, distinct from price freshness. Unavailable input must not become an empty successful live catalogue. |
| Subscription eligibility | Explicit unavailable state or versioned eligible/ineligible policy. Eligibility is not a paid entitlement; COM-06 must enforce benefit reservation separately. |
| Co-brand | `null` until rights are recorded; Nike metadata needs its own versioned permission, expiry and exact authorised product identity. A SiS approval cannot imply Nike rights. Missing/expired/mismatched permission blocks the co-branded listing without relabelling historical records. |
| Clinical mapping | Exact product/SKU/variant/catalogue revision, analyte identity/unit/interpretation version, rationale and dose instruction/source, with versioned clinical approval. Resolve supplier identity first; a mismatch suppresses the whole item. No regex or generic abnormal-marker fallback. |
| Disabled mapping | Explicit disabled reason, with `null` rationale, dose and clinical approval. This is the only mapping state represented by current fixtures. |

Fixtures in `test/commerce/fixtures/catalogue.ts` contain the four existing ESN identities, disabled mappings and an **empty approved mapping collection**. SiS responses cover missing supplier inputs, missing supplier approval, stale price and unavailable co-brand permission, each with `status: unavailable` and no products. They contain no invented SiS SKU, product, price, dose, approval, tier benefit or Nike permission. There is deliberately no approved-product success fixture: the clinical/product owners must provide that input first.

Before re-enabling, TL must obtain approved supplier records (including variants, prices and fulfilment terms), a named clinical owner's approved identity/rationale/dose mapping, and explicit scoped co-brand permission if used. Add owner-provided success fixtures and negative identity/unit/revision/expiry cases before connecting a validated server implementation. Keep mappings disabled while any required input is absent.

Future COM-08/09 contracts must bind fulfilment to a confirmed paid order and immutable accepted stack version; reorder requires a fresh quote. A new result creates a reviewable proposal and must not rewrite accepted stacks or old orders. These interfaces remain dependent on CORE storage, COACH plan revisions and TL shared-contract decisions.

## TL integration and verification

From repository root, TL can review and apply:

```sh
git apply --check imulab-client/features/commerce/integration/mock-recommendation-suppression.patch
git apply imulab-client/features/commerce/integration/mock-recommendation-suppression.patch
COMMERCE_VERIFY_INTEGRATED=1 node --test imulab-client/test/commerce/recommendation-suppression.test.mjs
```

Before integration, verify the proposal without editing shared files:

```sh
node --test imulab-client/test/commerce/recommendation-suppression.test.mjs
```

The suite requires Node 24 and the repository's baseline commit. It parses the provider with Node's TypeScript stripper, executes its actual plan builder and trend/deduplication helpers in a VM with synthetic data, and substitutes only generated IDs and the display/disclaimer constants. It imports no provider runtime or vendor client. Temporary copies are cleaned up. After integration, use the explicit integrated mode; the default mode intentionally requires an unapplied patch.

Validation on this branch: six proposal tests pass, including the baseline magnesium reproducer, 90 abnormal-marker/status combinations, eight marker-order/empty/optimal/history scenarios, retest compatibility, preserved ESN identity and unavailable fixture checks. Running integrated mode against the unchanged provider produces the expected two failing suppression tests (four other tests pass), proving the integration dependency remains. Patch dry-run and strict typecheck of the new contract/fixture files pass. Node emits module-type/experimental-stripping warnings; no package configuration was changed. Full app typecheck/lint, device flows and live services have not been run; the audit's unrelated baseline errors remain outside this workstream.

The [TL-02 review](integration/TL-02-REVIEW.md) records feedback on the unfrozen entitlement candidate and the evidence available for TL-03. No dependent runtime integration is released by that review.

## Acceptance handoff

| COM-01 criterion | Evidence / remaining dependency |
|---|---|
| Magnesium cannot receive EPA/DHA text/dose | Baseline defect reproduced; patched generator produces zero product items across all covered inputs. Runtime completion requires TL to apply the patch. |
| Unapproved mappings disabled | Every product branch, generic fallback and unconditional protein item removed in the patch; current fixtures have no approved mappings. Runtime completion requires TL integration. |
| No generic abnormal-marker prescription promoted as approved | Owned catalogue approval claims removed; patch suppresses generic fallback and explains unavailability. Other plan surfaces remain COACH-owned. |
| Approved mapping fixtures with clinical owner | Disabled and unavailable fixtures prepared. Approved fixtures/re-enable remain blocked on actual product/clinical inputs; no approval is claimed. |
