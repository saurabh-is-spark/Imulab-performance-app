# Bounded LAB order error redaction supporting CORE-03

30 September 2026. TL releases this independent safety correction under the
existing CORE-03 redaction requirement, keeping LAB's file ownership. This does
not start or accept LAB-04/05, enable Alderley integration, or change TL-02.
Accepted integration is0481110; CORE-05 and all dependent runtime holds remain.

Use the existing IMULAB – BLOODS task and worktree7218. Verify clean checkout,
preserve codex/sprint-bloods at87bc197 and create codex/sprint-lab-error-redaction
from the integration commit containing this release. Do not overwrite other work.

## Exact scope and decisions

Permitted edits only:

- imulab-backend/src/handlers/labOrderHandlers.mjs
- imulab-backend/src/lab/upsert.mjs, solely a typed marker for its existing
  createCanonicalOrder duplicate-order/sample check
- imulab-backend/test/lab/order-errors/ for focused tests/handoff

The current order handler stores a caught provider exception's message inside
labResponse, and returns a caught createCanonicalOrder exception's message to
the caller as409. Both can expose sensitive values or falsely classify unknown
storage failures as conflicts. Correct exactly these two catch boundaries.

1. When adapter.postOrder throws, retain the existing skipped:false/status:0
   failure metadata but replace the caught value with a fixed non-secret reason.
   Do not read, stringify or persist the thrown value or its message/stack/cause.
   Use body:{error:"Lab order submission failed."}. Do not add ordinary logs.
2. Export a small LabOrderConflictError marker from upsert.mjs and use it only
   for the existing findOrder/findSample duplicate branch. Preserve that branch's
   existing fixed message. No new store fields, writes, matching, transaction,
   migration, adapter, retry or lifecycle behavior.
3. The order handler returns a fixed409/IDEMPOTENCY_CONFLICT envelope only for
   that marker, using the already accepted requestId(req) helper. Exact message:
   "Lab order already exists."; retryable:false; no details. All other thrown
   values in this catch go through existing sendRequestError(req,res,error),
   yielding a safe500/INTERNAL_ERROR. No message-based exception classification.
   The normal actual-server boundary supplies the matching X-Request-ID header.

Keep the normal success response unchanged. This correction deliberately does
not redesign the prototype's outbound-before-persist ordering or its local201
after a provider throw. Those incomplete lifecycle semantics remain held under
LAB-04/05 and cannot establish remote order success. Do not send a real order,
contact Alderley, introduce credentials or claim a live integration. Returned raw
provider response retention, trusted patient matching and approved ingress are
outside this small catch-boundary correction. Document those limits honestly.

Do not edit shared router/http/providers, generic CORE helpers, frozen documents,
packages, deployment or managed resources. CORE-03 admission/origin/body limits
must remain unchanged. No new ticket numbers or ownership amendments are needed.

## Required evidence

Use synthetic local data and substituted provider work, with real external
transport blocked. Reproduce Error/string/object/cause failures containing a
unique secret/health sentinel. Show the sentinel absent from responses, stored
labResponse and ordinary logs; verify fixed status:0 failure metadata. Include a
positive order control, the real duplicate branch's typed marker and safe409,
and unknown persistence Error/string/object failures yielding safe500 rather than
409 or leaked details. Prove unrelated synthetic records and accepted success
fields remain intact. Where a loader is needed to inject a persistence failure,
substitute only that boundary and include actual-handler/HTTP evidence.

Run the relevant LAB runtime regressions and backend checks once after the fix.
Fixture success alone is not runtime acceptance. Submit a scoped commit with
commands/results and exact limitations. TL will independently verify the leak
reproducer and integrate only the reviewed files. No main merge, production,
vendor actions, new external data, paid service or downstream release.
