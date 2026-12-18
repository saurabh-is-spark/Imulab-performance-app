# QA: run13 scoped source-evidence decision

10 October 2026. Independent offline review of evidence commit `a1c85db0306dfaa394aaee1673159716e51b07bd`, executed source `8dbcca8c93b64edfeff5d27554c680814e615aec`, run `24b3cbb3-5d50-4c6d-b35e-23f335d9ac7c`.

## Definitive dispositions

| Scope | Decision |
| --- | --- |
| Source-value provenance for the three observed synthetic sessions, and unchanged A1 anchor across the observed refresh | **ACCEPTED**, limited to these retained observations; not a completed in-window proof or general lifecycle guarantee. |
| Run13's prescribed complete local send/receive interval inside the 45-second window | **NOT ACCEPTED**. Recorded completion is late; actual SQL observation/receipt before closure is not independently established on the local clock. |
| Whole E1-02, CORE-05, QA-02, D-02/D-03 runtime adoption, runtime clock binding and phone acceptance | **NOT ACCEPTED** by this dataset. Existing separate gates remain. |

**The late receipt does not invalidate the observed source values, but it cannot pass the specified timing procedure.** These are separate decisions, not a waiver or a relabeling of the original report. Keep `OBSERVED_NOT_ACCEPTED`, `sourceAuthoritative: false`, pending inventory comparison and null application effects unchanged in that immutable artifact.

## Integrity and observed guarantees

All 38 declared artifact SHA-256 values match immutable Git bytes and the requested Desktop evidence copies. Both nested evidence maps, all four exact receipt strings, approval/source/claim/cue/outcome bindings and chronology reconcile. All 11 source-manifest files match the executed commit and previously accepted collection-tool bytes at `d6792fb`; QA `427fdab` is reused, not repeated. Frozen reference hashes match `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. No concrete artifact/source mismatch was found.

- Artifact hash-manifest SHA-256: `7b4e73f49637fb0b21f5443aeeefaf24279e5b379c551a116cd6c638428ceb8f`.
- Original report SHA-256: `3a4d682f32be59a2d8c5666bee9a482780ae09ca45b9619144d8e60f94357a27`.
- CSV SHA-256: `a34faaede96a33a4f967e4c2db0f26ad25821b4106d2595ab6eed38b08451d25`.
- Exact approval-string SHA-256: `7662bdecbd8f286d3cbc6bd6740434eed2d185d3af17fdc31fa063228b573a1d`; consumed claim and exit-0 outcome bind the original report, not acceptance.

The six-column CSV exactly reproduces the three inventory JSON rows. Each of the four signed-sample records has exactly one matching subject/session-digest row, identical original milliseconds and `source_valid=true`. A1/A1-refreshed retain `1791659308276`; A2 is `1791659308814`; B1 is `1791659309342`. Three distinct session digests and the A/B subject mappings reconcile with both fixture inventories. This is an independent database-value comparison, not merely equality between two token claims.

The retained verifier output and bound unchanged hook source support the original-row derivation: `imulab-backend/test/core/platform-e1/managed-hook-candidate/install.sql:120` at the executed source selects `auth.sessions.created_at` by both session and subject, rejects missing/nonfinite/future database source, then floors epoch milliseconds and checks conflicting claims. The independent query at `docs/technical-lead/sprint/checks/staging-session-anchor-inventory.sql:11` uses the same digest/rounding semantics and a same-database validity predicate. Successful issuance plus the matching export establishes this positive path for these sessions; it does not establish every failure path, MFA flow, delayed activation or clock relationship.

The inspected screenshot corroborates the expected project/query, `FROM auth.sessions`, fixed subjects and three-row result. Both accessibility captures, including the file named `anchor-inventory-right-ax.txt`, expose the same first four columns, not all six. Their row identities/digests match the CSV; original milliseconds/validity come from the retained full CSV, not those captures. The later export of the existing result without rerunning SQL is the retained operator account. Neither export time nor database `observed_at` supplies the absent local receive timestamp.

The 16 recorded probe calls retain successful login/current-user/refresh controls and three cleanup-204/exact-token-403 `session_not_found` pairs. No clock disagreement was recorded; no skew bound follows. Saved hook evidence records enabled then disabled custom-token hook, with email denial enabled. Final five-fixture JSON matches every saved accessibility row: zero sessions, no canary account, A/B accounts retained, database observation `2026-10-10T19:10:53.775264+00:00`. This is scoped cleanup, not project-wide inventory. The no-email receipt correctly binds the Auth-log excerpt containing 403 and the denial message; the early PNG is explicitly not denial evidence or an SMTP audit.

## Procedure versus frozen security

The **test-procedure** requirement predates the run: `docs/technical-lead/sprint/CORE05_MANAGED_HOOK_OPERATOR.md:39` at executed source `8dbcca8` requires both local send/receive times inside the completed window and says a late comparison fails that proof. `docs/technical-lead/sprint/CORE05_MANAGED_HOOK_OPERATOR.md:96` explicitly separates database and operator clocks. `imulab-backend/test/core/platform-e1/session-anchor-candidate/HANDOFF.md:80` likewise requires independently reconciled in-window SQL observation. This gate remains failed; there is no 69-ms tolerance.

The **frozen security** requirements at frozen `8b85ae` are current subject-bound provider/application authority and exact 12-hour/30-minute expiry with tombstones/fences (`docs/technical-lead/sprint/TL-02_PLATFORM_BINDING.md:16`); absolute age and initial activity anchored to provider creation, never refresh/first use (`docs/technical-lead/sprint/TL-02_PLATFORM_BINDING.md:22`); and real managed integration evidence (`docs/technical-lead/sprint/TL-02_PLATFORM_BINDING.md:46`). Those requirements do not prescribe a 45-second browser capture interval. The unchanged `tests/security/platform-e1/protocol.json:57` requires source semantics/precision and additional E1-02 flows; this one positive comparison does not satisfy them all. Nor does it adopt the hook as the frozen runtime bridge.

Value provenance depends here on the independently retained row identities, exact values, verified source and refresh match, not on mapping a database timestamp onto a Mac clock. It is therefore supportable at the observed database snapshot despite the late UI completion. What remains unproved is the extra temporal assertion that the complete SQL observation/receipt occurred before the local window closed, plus the separately unexercised runtime guarantees—not a newly discovered mismatch in the original session anchor.

## Exact missing proof and next owner action

Window opened `1791659310191`, scheduled close `1791659355191`, actual close `1791659355192`; local send `1791659322663`, recorded receive/capture completion `1791659355261`. Completion is **69 ms after actual close / 70 ms after scheduled close**. Retain every value. The collection-loop explanation does not prove an earlier receive; database times, the five-second SQL timeout and later cleanup cannot reconstruct one.

To pass the unchanged timing procedure, the smallest missing artifact is an already-recorded local-clock result/response receipt bound to this exact query/result and run, establishing completion within the prescribed window. None is present in the reviewed dataset. A new attempt cannot retroactively provide run13's missing timestamp.

**TL next:** integrate this scoped decision and record run13 as accepted observed source-value/refresh evidence with a failed collection-timing procedure; retain the original artifacts and consumed approval. Explicitly record that distinction in the release evidence, not a timing pass or a silent procedural waiver. No further password entry or repeat of run13 is needed to establish the narrowly accepted value-provenance fact. If a later release specifically requires the separate timing guarantee, TL must name that requirement and review only its missing proof before proposing any new action; this review authorizes none. CORE's runtime/clock work remains under its existing separately gated ownership, not a new task or release here.

QA performed only offline artifact reconciliation and source reading: zero tests or managed calls, no credentials/private ledger access, new agents, resources, spending or runtime edits. Valid run7/8/12 and local-tool evidence remains reusable without repetition or expanded acceptance. This review completes the bounded QA decision; it does not close unrelated sprint tickets.
