# COMMERCE handoff

## Owner response

COMMERCE handoff, based on existing records only. No new inspection, tests, changes or external actions were performed. TL reports current integration at `660278a99d0515951fa9d03fa0fa1422e9299753`; my last recorded owner commit is `00223f42bb97a4e9530dd712bbe5ffa639498a84`.

**Owned scope and files**

COMMERCE owns the partner product screen, admin payouts screen, currency/external-checkout helpers and commercial documentation. Proposed ownership covers backend commerce modules/tests and client commerce features/services/tests. Shared routers, providers, types/contracts, packages, layouts and migration registration remain TL-owned.

Principal handoff artifacts:

- [COM-01 audit and integration record](imulab-client/features/commerce/README.md:1)
- [TL-02 acknowledgement](imulab-client/features/commerce/integration/TL-02-DRAFT-2-ACK.md:1)
- [COM-02/03 specification handoff](imulab-backend/test/commerce/HANDOFF.md:1)
- [Scoped evidence](imulab-backend/test/commerce/evidence.json:1)

**Accepted work and evidence**

COM-01 was accepted at owner commit `aea2f4091c701d2496445f5c2bded2767da27357` plus TL’s central suppression `ac5c491a0fdfcac251bf41f426da26528e707c29`. The audit reproduced magnesium receiving EPA/DHA rationale/dose. Central suppression removes every automatic product mapping, including the generic abnormal-marker fallback and unconditional protein item. Historical ESN identities/orders remain intact. Six integrated checks passed, including 90 abnormal-marker/status combinations.

Entitlement review acknowledgement was committed at `36d0b0ffe238da759947c9998a9f5c1e4a45130c`. Subsequent TL reconciliation resolved the recorded allocation, reservation-group, replay, expiry and uncertain-outcome questions.

COM-02/03 **fixture/specification preparation** was accepted at `00223f42bb97a4e9530dd712bbe5ffa639498a84`, merged centrally at `58eaac3`, and recorded at `41e67d7`. It contains 32 specifications covering catalogue availability, price freshness, full-cart integrity, checkout destinations, replay and unpaid outcomes. Thirteen fixture checks passed, including seven mutation controls. The 117 canonical specifications normalized; frozen artifact hashes, five-file ownership and whitespace checks passed.

**Preparation-only work and dependencies**

COM-02/03 parent runtime tickets remain incomplete. No catalogue persistence, checkout endpoint, processor adapter, billing lifecycle or entitlement implementation was delivered. Approved SiS, Nike × SiS, clinical-mapping and processor-contract fixture collections remain empty. Generic synthetic prices/products are test inputs, never approved supplier records.

Runtime requires a fresh bounded TL dispatch, confirmed predecessor acceptance for CORE-04/06 and applicable COM-02 dependencies, verified supplier/processor contracts, clinical mappings where required, and explicit co-brand rights. TL-02 is frozen and Supabase selected; neither establishes commerce readiness. Per the latest TL notice, managed app-session acceptance remains outstanding, its latest one-run proposal is HELD for specific permission, and FE-02 remains held until CORE-07.

**Evidence limits and next task**

Evidence is local and synthetic. This workstream supplies no managed-provider, production, actual commerce SQL/concurrency or physical-phone proof. Fixture success is not runtime acceptance.

This handoff is the only currently requested action. A next implementation step needs a fresh TL dispatch; historical permissions must not be reused.

Focused commands already run:

```sh
node --test imulab-backend/test/commerce/com02-com03.spec.test.mjs
COMMERCE_VERIFY_INTEGRATED=1 node --test imulab-client/test/commerce/recommendation-suppression.test.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner COMMERCE --base ce3fffd --head HEAD --committed-only
git diff --cached --check
```
