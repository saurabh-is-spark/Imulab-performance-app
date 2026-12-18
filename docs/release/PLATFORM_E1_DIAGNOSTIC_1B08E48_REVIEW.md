# QA: local anchor-rejection diagnostic

10 October 2026. **ACCEPTED FOR LOCAL TEST-DIAGNOSTIC INTEGRATION ONLY.** No blocking finding in this bounded delta. No managed release or explanation of run9's cause follows.

## Scope and pins

- Candidate `1b08e48b869256fbf1359548eee3f4b5ec3a1b71`, parent `e8c68805c55beeac796f771e0fd6e3856195aba5`, matches the three-file grant at `908155a5089bd1d7a98029ce29e5a687f750210e`: probe, focused test and handoff only. The probe delta is nine added/two removed lines.
- Probe SHA-256 `a1d20ec1e498e94b50dc8c3b9ef7aad38213705a8ef8c98b13e54e00436e3012`; test SHA-256 `7378a2236044c6b8bd494d1fec2e776b4d0ed6f7fbe5b9ddac590e5c0b89a29c`. Both independently match the committed handoff's tested-byte pins. Handoff SHA-256: `20ce2a87bd0d15667632e9afd56dede5728817b859eac8db78e515910fb5cdca`.
- Sixteen checked supporting inputs remain byte-identical to the parent, including operator/launcher/private input/ledger/transport, signed fixture, four hook SQL files, offline guard, QA protocol and backend lockfile.

## Independent source disposition

The UUID guard still runs first and alone sets `unreconciledMutation` for this rejection. Integer, negative, validator-clock and issuance-second predicates retain the same order and short-circuit behavior. The validator clock is still read exactly once only after the integer/nonnegative guards pass. No tolerance, coercion, fallback, extra request, retry or changed cleanup path is introduced.

`Object.hasOwn` distinguishes missing from present non-safe-integer only after the original integer predicate has failed; it cannot change acceptance. All six emitted subtypes are fixed literals. Only `sessionAnchor.failureSubtype` is added on this rejection; `SESSION_ANCHOR_INVALID` remains the top-level reason. No raw claim/value, identifier, timestamp, token or arbitrary exception text is added. Successful anchor checks, refresh-conflict checking and non-anchor modes retain their existing behavior.

The unchanged operator still requires probe hash `5fb23eda5767a008e463821866d650695811f72edbe8c68b4ba62a954fbac2ec`. This candidate therefore fails that managed source check before private-input consumption/dispatch. That is intentional and compliant with the grant, not a request to update the pin here.

## Evidence and limits

CORE's recorded result is **15 passed, zero failed/skipped**, Node v24.13.0, 58.717083ms. TL identifies turn `01a125e4-83bb-7230-8ed6-9de4853e3ee0`, execution `exec-1c1954bb-3f99-4a1f-b9bd-06a127bf0de9`, and preserved the tested bytes after CORE hit usage before committing. QA verified the source/handoff hashes and inspected all 15 cases; this is attribution to CORE, not a separately rerun or independently retrieved execution transcript.

The focused cases cover six subtypes, first-failure precedence, clock-read counts, rejection/cleanup/redaction, zero/equality boundaries, earlier subject rejection and other-mode bypass. Positive/other-mode cases deliberately stop at the first current check. Source equivalence and this evidence resolve the review without further tests. QA ran **zero tests or managed calls**, added no test cases, accessed no credentials and changed no runtime, hook, frozen or other-agent files.

Run9's original report remains unchanged and its exact failed numeric/time predicate remains unknown. The consumed approval and one-attempt stop rule remain in force. A separately authorized source-pin/procedure release and specific managed approval are still required before any future execution. No repeat password request, new agent, dependency install or baseline rerun is justified by this acceptance. CORE-05, QA-02 and phone acceptance remain open/gated.
