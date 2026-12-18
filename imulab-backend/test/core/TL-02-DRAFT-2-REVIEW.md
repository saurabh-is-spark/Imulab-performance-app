# CORE acknowledgement of TL-02 draft.2

Reviewed exact integration commit `b93b28f`, version `0.1.0-draft.2`, using `CONTRACTS.md`, `TL-02_RECONCILIATION.md`, `contract-fixtures.json` and `contract-review-cases.json`. Status remains `NOT_FROZEN`. This review supersedes the draft.1 technical comments in `TL-02-REVIEW.md` where draft.2 resolves them.

TL reports CORE-01/02 accepted and integrated, including the shared roster/client/build changes, at `176cdb2`. This CORE worktree remains on its own accepted `67e4436` application changes; no synchronization or new runtime scope is implied. Production remains disabled.

## Acknowledged

CORE acknowledges the reconciled identity/action/error precedence, preserved internal IDs and environment/authority-scoped subject mapping; explicit relationship-bound grants and observation selectors; independent export/AI permissions; no cross-grant selector multiplication; authorization revision checks on protected writes; current-policy idempotency replay before stale-revision checks; durable outbox/reconciliation and separate post-rollback denial audit; and versioned legacy DTO/error/environment adapters.

The added setup actors, sessions, resources, clocks, relationship/grant receipts, positive controls and race preconditions resolve the earlier reliance on unstated actor/resource defaults. The verification labels are explicitly test-adapter instructions, and runtime execution is correctly marked blocked. Agreement on a selected provider/store test interface can precede its implementation; passing runtime proof belongs to the subsequent dispatched tickets.

CORE has two remaining technical clarifications before an unconditional acknowledgement of the detailed adapter/transition contract. They concern specification and fixture normalization, not a request to start implementation.

## 1. Define the dispatch/revocation ordering point

Reconciliation section 3 says a committed revoke blocks subsequent dispatch and workers reauthorize immediately before dispatch. It also excludes network calls from database transactions and correctly declines to promise undo of already-dispatched work. The exact boundary is still ambiguous when this schedule occurs:

1. Worker reads authorization revision 1 and passes reauthorization.
2. Revocation commits authorization revision 2.
3. Worker sends its external request using the earlier decision.

The current schedules cover revoke before worker reauthorization and revoke after external dispatch; neither covers that gap. A local transaction/lease fence cannot on its own prevent a network send already authorized by a paused worker, or make a vendor reject a stale worker.

Proposed clarification: define a durable, transactionally fenced `dispatch_started` transition as the ordering point, checked against current authorization in the same transaction. A revoke committed before that transition prevents it; a revoke committed afterward treats the effect as already started/possibly dispatched, blocks new claims and further effects, and denies result publication pending cancellation/reconciliation as applicable. Be explicit that a network send already admitted at that ordering point may still reach the vendor afterward. A stale fence prevents local completion/publication; external duplicate prevention requires vendor idempotency/fencing or unresolved-effect reconciliation. Do not describe local fences as guaranteeing external effects cannot occur.

Add a deterministic schedule with the worker paused between the authorization check, the committed dispatch transition and the network send, and assert the selected ordering semantics. If TL requires a stricter no-network-send-after-revoke guarantee, record the additional coordination/provider mechanism instead of relying on a pre-call read. This clarification does not require a vendor choice or runtime implementation now.

## 2. Make fixture replacement semantics lossless and explicit

`contract-review-cases.json` describes `input` fields as case-specific replacement instructions. In `mental-profile-explicit-selection`, `input.grantReplacement` expects 200 but omits `grantId`, `clientId`, `granteeSubjectId`, `revision`, `approvedBy`, `approvedAt`, `expiresAt` and `revokedAt`. A literal replacement is invalid under the candidate, especially its explicit rule that missing expiry is invalid. The intended positive outcome is achievable by preserving the base grant's identity/receipt/time fields, but that preservation is not specified, and no target grant ID is supplied in this case. The selector-negative cases also use partial `grantReplacement` objects; the original file uses `grantOverride`, while another review case uses `grantSelector`.

Proposed clarification: name the target grant explicitly and either supply the complete effective grant per case, or define a test-adapter normalization contract: shallow patch named grant fields, replace `selector`/`actions` as whole values, preserve only explicitly identified baseline fields, and validate the resulting full record. Missing target must fail. Do not deep-merge selector discriminators or manufacture omitted expiry/approval defaults. A scope change used solely to prepare a fixture must not imply that the runtime may reuse an old blood approval for newly requested mental access.

Apply the same declared patch-versus-replacement convention to session/resource overrides and grant-list replacements; define that an explicit `grants: []` replaces the baseline list rather than merging it. Add a positive control for the normalized mental grant and a negative case with omitted expiry, both independent of whichever identity/store driver is selected. The adapter interface can remain unimplemented until dispatch.

## Selection gates and review evidence

D-01 still needs estate evidence from the user/platform owner. After that inventory, D-02 identity and D-03 storage are CORE/TL technical selections; they are not treated here as additional user design decisions. No provider is guessed and no new account/deployment evidence is claimed. The earlier reuse-first proposal remains applicable. A frozen version/commit, selected-provider/store adapter interface and explicit dispatch are still required before CORE-03/04+ runtime work.

Read-only structural inspection of the exact committed JSON passed: both files parse as synthetic `0.1.0-draft.2`/`NOT_FROZEN`; all 82 case IDs are unique (13 original policy, 24 original transition, 45 review cases); 38 explicit policy/precondition/control requests resolve their actor/session/resource references and actions; every case remains `BLOCKED_DRIVER_BINDING`. These checks establish fixture reference consistency only, not policy or storage behavior. The partial-grant issue above was confirmed by checking the supplied field names. Application tests were not rerun because this change is documentation-only.

Only this owned review and the historical-review pointer are changed. No shared contract, fixture, accepted baseline, production setting or application source is edited.
