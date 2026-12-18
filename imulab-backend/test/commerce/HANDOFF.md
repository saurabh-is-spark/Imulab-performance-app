# COM-02 / COM-03 frozen-contract fixture handoff

Owner: COMMERCE. Prepared 21 September 2026 on `codex/sprint-commerce-sis` after a clean fast-forward merge from `36d0b0f` to dispatched integration baseline `ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d`. Existing owner work is preserved. TL-02 version **1.0.0** is frozen at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.

**Delivery is fixture/spec preparation only. COM-02 and COM-03 parent tickets are not complete.** No catalogue persistence, quote/checkout endpoint, provider adapter, payment handling, migration or activation is implemented. TL remains the sole shared-file editor and integration owner.

## Files and fixture boundary

- `com02-com03.fixtures.mjs`: 18 catalogue/checkout desired-outcome cases, seven complete-cart handoff comparisons and seven checkout-destination cases; 32 specifications in total.
- `com02-com03.spec.test.mjs`: 13 specification-integrity checks, including seven mutation controls. Uses the frozen `fixture-input-v1` normalizer with explicitly supplied owner setups; importing it also validates the unchanged 117 canonical specifications.
- `evidence.json`: scoped local check results and unfulfilled runtime prerequisites.

All new executable files are under `test/commerce`; nothing is imported by an application module. Every scenario carries `execution: BLOCKED_RUNTIME_DEPENDENCIES`. The cases describe expected future behavior; passing checks validate fixture shape, arithmetic, references and negative controls, not a working commerce service. The selected CORE adapter has not been bound or invoked.

The `unavailable` setup represents the current commercial input state. The separate `synthetic` setup supplies two generic test products and an arithmetic quote only. Its records carry synthetic provenance; its evidence and charge policy are explicitly synthetic; provider and actor-verification bindings remain unavailable/blocked. These are hypothetical internal boundary inputs, not an API configuration that bypasses missing dependencies. The synthetic legacy order uses the existing `esn-p2` identity with a fabricated test amount, explicitly labelled synthetic; it is not a copy of a real order or a current price.

`approvedRecords.sis`, `nikeSis`, `clinicalMappings` and `processorContracts` are empty. Existing client approved mapping fixtures remain empty too. No product or dose is attributed to SiS/Nike, no commercial approval receipt is invented, and no processor/vendor wire format, endpoint, event name or signing protocol is selected. The `.invalid` destination is a parsing fixture, not an operational allowlist or a reachable checkout.

## COM-02 catalogue specification

| Boundary | Desired contract / fixture evidence |
|---|---|
| Unavailable versus empty | Missing supplier inputs/rights return the frozen safe 503 capability envelope. An authorized, genuinely empty synthetic catalogue returns `{ items: [], nextCursor: null }`. A successful empty response must not conceal a supplier outage. |
| Identity and provenance | Product ID, supplier SKU, variant and catalogue revision stay linked. All owner test entries are generic synthetic records, separate from approved product collections. Retain existing ESN identities and historical order snapshots. |
| Price freshness | Keep supplier observation and expiry distinct. At the supplied exact expiry boundary, inspection exposes stale status and the original observation time; quoting is ineligible. Never stamp fallback data with a fresh observation time. The exact live supplier freshness policy remains an external input. |
| Availability | If either quoted item is unavailable, the complete cart cannot proceed silently with just the remaining item. |
| Eligibility, rationale and rights | Subscription eligibility remains unavailable in these fixtures; no entitlement is inferred. Clinical mapping and co-brand fields remain null. Missing Nike permission cannot be substituted with SiS or ESN approval. |

The earlier client `catalogueContract.ts` remains a domain-local draft, not a changed public DTO. A future TL adapter must use frozen public versioning/list/error conventions and supplier-approved records. No listing is enabled by this preparation.

## COM-03 checkout specification

Internal operation labels such as `checkout.create` are proposal labels for fixture requests, not registered routes or capabilities. Shared router/provider/DTO registration requires a separately reviewed TL edit after runtime dispatch. Existing `purchase`/`ProductOrder` shapes are not silently redefined.

| Proposed boundary | Required behavior |
|---|---|
| Server quote | Pin quote ID/revision, client ownership, exact accepted plan content version, catalogue identity/version, every SKU/variant/quantity, GBP integer minor-unit line amounts, total, charge policy and expiry. The two test lines have different quantities and prices to expose first-item-only handoff. Toy totals do not define taxes, shipping, discounts or supplier pricing rules. |
| Client request | A checkout request references quote ID and expected revision; the transport supplies the operation-specific idempotency key. Request bodies cannot establish the actor, unit price, total, clinical approval or payment state. Unknown price fields are rejected. |
| Complete cart | The internal handoff snapshot must match the server quote in full. Missing second line, changed quantity/SKU/variant, total or currency fails before dispatch. These snapshots are not a proposed processor payload. A future supplier/processor adapter must prove its actual supported transfer contract preserves this invariant. |
| Pending intent versus order | A synthetically prepared intent remains pending with null confirmed-order and payment-evidence references. No paid order, commission or entitlement follows from preparation, abandonment, browser-open failure or a success-looking browser return. Verified billing is COM-04 and remains held. |
| Repeat request | Use the frozen environment/actor-kind/principal/operation/key identity and server-computed `request-v1` fingerprint. The same identity/request replays the same intent with no new effect. Changed request under that identity conflicts. Test receipts contain normalized requests only; they are neither caller-supplied fingerprint authority nor payment evidence. |
| Ownership and version | Inaccessible quotes are concealed 404. Expired quotes and unresolvable/mismatched accepted content require a conflict/requote, never substitution of the latest plan. Retained historical accepted versions must resolve explicitly; this fixture does not invalidate valid historical acceptance merely because a newer plan exists. |
| Destination | Require configured exact HTTPS origin and no userinfo. Reject HTTP, relative URLs, lookalike hosts, loopback and missing configuration. The local URL parser only checks fixture consistency; it is not a production URL-policy implementation. Actual approved provider URLs, redirects and validation rules remain TL-03/TL inputs. |
| Unknown delivery | After frozen `dispatch_started` admission, timeout/crash/lease expiry retains the existing intent in reconciliation with no automatic resend. No late client signal establishes definitive failure or payment. Future recovery must use approved provider evidence. |

All preparation/browser/rejection cases require zero paid orders, commissions, entitlements, external dispatches and historical-order writes. The full-cart positive control expects only one hypothetical internal pending intent. The unknown-outcome schedule refers to a previously admitted effect; its expectation of zero dispatches means **no additional dispatch**, not a claim that an admitted request could never have reached a vendor.

Frozen reservation-group, allocation, replay, dispatch-admission and revocation decisions are accepted unchanged. This work introduces no ledger/consume-release implementation or alternative booking model. Future product/test/session funding uses COMMERCE's frozen ReservationGroup only after COM-06 release and acceptance.

## Validation and owner evidence

From repository root:

```sh
node --test imulab-backend/test/commerce/com02-com03.spec.test.mjs
COMMERCE_VERIFY_INTEGRATED=1 node --test imulab-client/test/commerce/recommendation-suppression.test.mjs
node docs/technical-lead/sprint/check-ownership.mjs --owner COMMERCE --base ce3fffd --head HEAD
git diff --check
```

Results: 13 new fixture-integrity checks pass; all 117 existing specification cases normalize; all frozen artifact hashes match. Six integrated COM-01 tests pass, including 90 abnormal-marker/status cases. Owner-path and whitespace checks pass. Node's existing TypeScript-stripping/module-type warnings remain unchanged. No full app build, device, actual SQL/identity/authorization adapter, vendor, paid-resource or deployment check was attempted by this slice.

## Remaining acceptance gates

COM-02 needs accepted CORE-04 and verified TL-03 SiS feed/terms, approved product/clinical input where required, and explicit Nike rights before any co-brand publication. COM-03 also needs accepted CORE-06, COM-02 and approved processor/complete-cart/URL/quote inputs. CORE-05 supplies trusted credentials before CORE-06; fixture context cannot replace them. Persisted/restart/concurrent behavior and actual processor behavior need later implementation proof. COM-04 payment verification and COM-06 entitlements remain separately gated.

TL may integrate this owner fixture/spec slice after review. No shared implementation patch or migration is requested. Any future route/DTO/error-detail mapping is a proposal for TL review, not a newly frozen public API. This delivery claims neither parent-ticket acceptance nor live catalogue/payment availability.
