# TL-02 1.0.0 freeze and Wave-2 release notice

Published 21 September 2026 by Technical Lead. **TL-02 is FROZEN at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb` on `codex/sprint-integration`.** `contract-freeze.json` pins the normative documents/fixtures. Downstream owners must merge this commit through a clean branch merge and preserve all ownership constraints; never reset or overwrite another task's changes.

D-01 uses the user's explicit no-verified-estate planning instruction. TL/CORE selected Supabase managed Auth and PostgreSQL behind the existing Node API, with Render as the synthetic staging architecture target. CORE acknowledged the exact adapter/test boundary at ff86b14. The prior domain review gates remain valid because their 117 specification expectations are unchanged. Actual projects, credentials, regions/costs, managed-provider behavior and runtime proof remain subsequent gates. This is no paid-resource or deployment approval.

## Exact current release by owner

| Owner | May begin now | Required boundary / remaining holds |
|---|---|---|
| CORE | **CORE-04 implementation**, first critical-path ticket | CORE-owned persistence/test modules; disposable local SQL/synthetic data only. Review actual PostgreSQL concurrency/restart/migration proofs. Submit shared package/router/store changes as TL patches and exact migration paths/order for registration before integration. CORE-05 waits for accepted CORE-04; CORE-06 waits for accepted CORE-05. |
| CORE / Symphony | **CORE-03 is dependency-ready but reserved for the one bounded Symphony engineering canary; not dispatched yet** | Request-validation helper plus synthetic tests only. Actual isolated runner, scoped GitHub credentials, GitHub safe canary and exact TL grant must pass first. No general live dispatch. TL may release manual CORE-03 separately if necessary; this notice does not do so. |
| COACH | **COACH-02 final contract/fixture integration** | Use frozen grants/relationships and selected adapter. COACH-03 remains held for accepted CORE-04/06 and COACH-02. |
| EXPERIENCE | **EXP-01 final interface/fixture integration** | Generic expert identity, grants/reservation/schedule mappings; approved content stays unavailable. EXP-02+ runtime still requires backlog CORE, content/availability and commerce gates. |
| LAB | **LAB-03 frozen-fixture alignment only** | No live vendor assumptions. LAB-02 vendor/clinical approval remains outstanding; LAB-04/05 and other runtime prerequisites are not satisfied. |
| QA | **QA-02 selected-adapter fixture/scaffold preparation** | Preserve A45 failures and 300 blocked cases. Connect to actual implementations only as CORE/COACH prerequisites are accepted; no passing security claim from scaffolds. |
| COMMERCE | **COM-02 and COM-03 fixture/spec preparation only** | No persistence/checkout runtime, approved product records, provider effects or parent-ticket acceptance. Approved SiS/Nike fixtures remain empty; CORE-04/06, approved feed/terms and other TL-03 inputs still gate runtime. |
| WEAR | **WEAR-02 provider-neutral fixture/spec preparation only** | No real Garmin lifecycle implementation, invented protocol or provider calls. Garmin remains unavailable; CORE-04/06 and approved Garmin protocol/credentials still gate runtime. |
| ATHLETE | **No new runtime ticket** | FE-01/FE-T01 remain accepted. FE-02 is explicitly held until accepted CORE-07. Native rendering remains a release check. |
| TL | Prepare shared integration requests for CORE-04; retain sole integration authority | CORE-07 runtime waits for accepted CORE-05 and CORE-02. CORE-06 policy acceptance is still needed for protected integration. No broad feature work. |

Critical path is **CORE-04 → CORE-05 → CORE-06**, with TL-owned **CORE-07** after CORE-05/02, then **FE-02** only after CORE-07 acceptance. Finishing work is not predecessor acceptance: TL must review/integrate and issue the next ticket's release. Original BACKLOG.md, SPRINT_PLAN.md and OWNERSHIP.md remain byte-identical.

## Remaining user/external actions

No further user answer is needed to choose the technical identity/store design. Before provisioning/deployment, a concrete architecture/region/cost proposal needs approval and company-owned account/access confirmation. Proposed names are in docs/symphony/STAGING_PROPOSAL.md; do not create duplicate accounts or paste secrets into chat. Pilot decision-maker, clinical/review authority and operations owner remain to be named before operation.

TL-03 still requires lab specifications/approved examples and HL7 decision; Garmin partner protocol/access; approved SiS feed and clinical mappings; Nike co-brand rights; payment processor contract; Maya/content rights; real expert availability, cancellation/rescheduling and session entitlement terms. Symphony separately needs scoped GitHub credentials, real runner isolation and the GitHub safe canary. None is inferred approved from this freeze.

## Evidence and limits

117 specification inputs/expectations unchanged except publication metadata; normalizer passes. 25 QA contract/assertion-control checks pass. Symphony preparation 650ec02 is accepted/integrated at 66dfebf: 57 local checks pass and offline preflight releases nothing. These are not production/runtime acceptance. Security remains **13 pass, 45 fail, 300 blocked; no waivers**. Main remains a6f4acf; production and general Symphony dispatch remain disabled.

The imulab-sprint-coordination heartbeat has fulfilled its stop condition once this notice is delivered to the registered tasks and user. Stop that follow-up after delivery; do not enable a new recurring workflow implicitly.

Delivery completion, 21 September: all eight specialist notifications and the Symphony notice were successfully sent. An initial COMMERCE delivery failed during automatic approval review's usage-limit check; after the user's continue instruction, the same reviewed notification was delivered successfully. No permission check was bypassed. Compact task snapshots show CORE and the released fixture owners active; this records dispatch, not ticket completion. Automation imulab-sprint-coordination was set to PAUSED and its saved status verified.
