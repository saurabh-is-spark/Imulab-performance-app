# COMMERCE review of TL-02 candidate and TL-03 evidence

Current acknowledgement: [TL-02 draft.2 at b93b28f](TL-02-DRAFT-2-ACK.md). The draft.1 feedback below is retained as review history; draft.2 resolves its semantic concerns. TL has accepted COM-01 with central suppression at `ac5c491`; the original patch request below is historical and must not be reapplied to the integrated provider.

Reviewed the canonical read-only `docs/technical-lead/sprint/CONTRACTS.md` candidate `0.1.0-draft.1` and accompanying `contract-fixtures.json` on 18 September 2026. The candidate remains **NOT FROZEN**. Application work remains based on `a6f4acf`; no merge, reset, rebase, shared-file edit or dependent runtime integration was performed.

## Entitlement review

The candidate's allocation-level deduplication is appropriate: different verified events for the same purchase/period must not mint new benefits. Its operation-specific idempotency identities, request fingerprints and reauthorization before replay are compatible with commerce needs. Atomic reservation, consumed/released terminal-state protection, compensating adjustments for consumed refunds and reconciliation before releasing uncertain effects are also appropriate. This is review of proposed semantics, not proof of a running ledger.

The synthetic cases `distinct-events-same-allocation`, `concurrent-redemption`, `consume-repeat` and `release-consumed` cover the main invariants. Before freezing, clarify the following in the shared contract and extend candidate fixtures:

| Boundary | Concrete clarification / proposed case |
|---|---|
| Allocation namespace | Specify server construction of the provider/account scope already required by the prose, including environment isolation. Two provider accounts with the same external period ID must create distinct legitimate allocations; two event IDs for one account/period/benefit/beneficiary must create one. Do not accept a caller-supplied allocation key as proof. |
| Target reservation identity | Define uniqueness for a target operation independently of request idempotency keys. Retrying one booking/order under a new key must not create a second active hold for the same required benefit quantity. If one target can draw from multiple allocations, model those allocations as one reservation group with an explicit total. |
| Replay versus stale revision | After current authorization and request fingerprint validation, a matching completed operation should replay even if its original expected revision is now stale. A new operation with that stale revision must fail. This makes the candidate's replay promise explicit without bypassing revocation. |
| Consume/release race | Concurrent consume and release against the same reservation revision must yield one terminal transition; the losing conflicting action cannot spend or restore balance. A new consume key after consumption cannot debit again. Release of consumed state remains 409 as specified. |
| Expiry and late evidence | Define boundary behavior at `now == validUntil` and `now == reservation.expiresAt`, with no new reservation from an expired allocation. Releasing a hold after its allocation expires must not create spendable expired credit. Late verified success while an effect is uncertain stays in reconciliation until policy resolves it; no automatic release/resend. |
| Evidence authority | Name the verified business milestone required for consuming each benefit type once LAB/EXPERIENCE/supplier policies are supplied. A browser return, locally opened checkout or client claim that a booking succeeded cannot consume a benefit. No milestone or lease duration is invented here. |
| Adjustments and cancellation | Duplicate refunds/approved adjustments must be idempotent at the original allocation/business-adjustment identity, even when provider event IDs differ. Specify denial/reconciliation when cancellation/refund policy is unavailable; do not infer a fresh benefit or revive a consumed allocation. |

Reservation and booking/order capacity must remain within CORE's eventual transaction/outbox guarantees. No store, processor, duration, tier quantity or refund policy is selected by this review. The proposed catalogue's `subscriptionEligibility` describes policy eligibility only and cannot establish an entitlement.

The catalogue draft's `unavailable` fixtures represent an explicit capability state. A future HTTP adapter must use TL's agreed 503 `CAPABILITY_UNAVAILABLE` / `DEPENDENCY_UNAVAILABLE` semantics where applicable; it must not translate these fixtures into a successful empty live catalogue. TL decides the public `schemaVersion`, list envelope and compatibility adapter at freeze.

## Evidence available for TL-03

| Input | Evidence actually available | Current disposition |
|---|---|---|
| Processor and merchant account | `PRODUCT_ORDERS_API.md` describes a Shopify/web-store handoff. `AFFILIATE_GYM_COACH_PROGRAM.md` proposes real Stripe/Shopify gating as future work. Neither is an approved provider contract or verified merchant/sandbox account. No processor approval, event specification, signing configuration or tested account was supplied. | Unavailable; no checkout, subscription or billing activation |
| SiS supplier | Existing catalogue contains four ESN records and ESN source URLs in `lib/mockDb.ts`. No approved SiS SKU/variant/feed, current authoritative price, stock, subscription inclusion or fulfilment/reorder terms were supplied. | Unavailable; preserve ESN IDs/orders; SiS product fixtures empty |
| Nike × SiS rights | User scope names Nike × SiS; the design document's Nike Training Club reference is visual inspiration. Neither grants co-brand or product rights. No rights record, authorised SKU scope, term or approved assets were supplied. | Unavailable; no co-brand product/permission fixture |
| Clinical mappings | Audit F05 and the baseline reproducer show magnesium receiving EPA/DHA text. No named clinical owner's approved product/rationale/dose mapping was supplied. | All automatic mappings suppressed in proposed TL patch; approved fixtures empty |

This is a repository/provided-material evidence inventory, not a claim that no external agreements exist. No vendor/account lookup, external request or service activation was performed.

## Original shared patch request — accepted centrally at ac5c491

TL should apply `mock-recommendation-suppression.patch` to `imulab-client/services/providers/mockBackend.ts`. It removes the unused product-deduplication helper and all automatic product rules inside `buildAiPlanFromHistory`, returns an empty `stackItems` list, and records mapping unavailability in notes. Existing retest behavior, catalogue records and order history are preserved.

The patch applies cleanly to the application baseline. COMMERCE has verified it in a temporary copy only. After applying it, TL should run `COMMERCE_VERIFY_INTEGRATED=1 node --test imulab-client/test/commerce/recommendation-suppression.test.mjs` from repository root and run the centrally managed client checks. This is the only requested shared implementation edit for this handoff.
