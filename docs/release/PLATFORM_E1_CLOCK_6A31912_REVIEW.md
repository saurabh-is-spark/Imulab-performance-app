# QA: non-authorizing clock collector

10 October2026. **ACCEPTED AS LOCAL NON-AUTHORIZING TEST TOOLING.** No blocking source finding. The operator release pin remains held; this is not a managed release or runtime-clock acceptance.

## Scope and source

Candidate `6a31912f1ce3696cca58d85c406222c8dd13d678`, parent `d8afcd2a397e3678736dcf81962803d7580e8a12`, changes exactly the three files assigned in the focused grant/ownership record. Probe SHA-256 is `dad4c2718da30f6c7d2461f0127a70deff45d0ada0dda2c8124df66b8468d240`. Sixteen supporting files remain identical; direct source comparison also confirms the JWT verifier, inventory window and request/cleanup schedule are byte-identical.

## Independent disposition

Both local-clock and issuance-second comparisons now produce independent fixed disagreement labels after mandatory UUID/safe-integer/nonnegative validation. One validator-clock reading is retained per structurally valid anchor; no offset, tolerance, normalization or fallback changes the original claim. Diagnostic fields contain only the fixed alias/labels and permitted synthetic numeric observations, not raw tokens, subjects, sessions or arbitrary messages.

JWT signature/issuer/subject/audience/exp/nbf/iat/lifetime checks remain mandatory and unchanged. Existing distinct-session, immutable refresh and current-token checks still execute; recording a diagnostic before a refresh-conflict rejection does not turn that rejected sample into accepted source proof. Structural rejection reasons/cleanup flags remain intact.

`sourceAuthoritative: false`, pending independent inventory, diagnostic-only clock use, null application effects and `core05Accepted: false` remain explicit. Clock disagreement may now reach the fixed collection window and ordinary cleanup, but `OBSERVED_NOT_ACCEPTED` is not successful source/runtime authorization. There is no automatic inventory comparator or acceptance gate introduced by these three files: the separate exact three-session/four-sample row/digest/original-time/source-valid comparison and in-window timing reconciliation remain a required external release-evidence gate. Missing/late/mismatched/ambiguous evidence cannot establish acceptance.

The unchanged hook's same-database future-source denial remains. A later matching inventory establishes provenance/validity at that observation, not historical clock skew, issuance-time validity by itself, or a trusted runtime clock binding. No expiry grace, timestamp clipping/substitution, cached authority, weakened revocation/fences or D-02/D-03 adoption follows.

## Reused evidence, including failures

Preserved verbatim TL metadata and both original logs in `PLATFORM_E1_CLOCK_6A31912_RESULTS.json`. Initial result: **39 checks,34 passed,5 failed**. Three new assertions compared recorded validation time with the later cleanup clock; the fourth used initial rather than issued JWT fixture time. The corrected assertions fit the unchanged advancing fixture. TL reports no probe implementation change between those executions; the targeted correction run is **4/4 passed**.

Therefore **38 distinct checks have passing evidence**, not all39 and not a new full-suite pass. The fifth initial failure is the intentionally held operator source-pin assertion. Current operator still pins `a1d20ec1e498e94b50dc8c3b9ef7aad38213705a8ef8c98b13e54e00436e3012`, so managed startup rejects this candidate before private input/dispatch. A controlled TL pin update and its specific check remain outstanding; do not label that check passed or repeat the38 successes merely to make a green aggregate.

Original log hashes: initial `17d1ef23ae24b409d4760d698cbc8e62bf502523384d32534bcf689cebf8c89c`; corrected `27f95d304726d7b3d0b5c79612e7009b54c21b43841294d017275f19c3f43e13`. Both match the named TL evidence copies and temporary logs. Metadata was uncommitted at review; its exact captured bytes/hash are retained, not presented as a pre-existing Git pin.

No additional security case was required by source inspection. QA ran zero tests/managed calls and accessed no credentials; no extra agent, dependency install, runtime/hook/frozen edit or previous-evidence rewrite occurred. Any future managed attempt still needs a fresh specific release and actual source-bound receipts. Run9/run11 historical limitations, CORE-05, QA-02 and phone gates remain unchanged.
