# QA: actual-window collection cue

10 October 2026. **ACCEPTED AS LOCAL NON-AUTHORIZING COLLECTION TOOLING. No concrete blocking finding.** This disposition does not release a managed attempt or accept source/runtime evidence.

## Exact scope and bytes

Reviewed candidate `d6792fbf4f5185484a983a510fab195d9d0d0f29`, parent `f37508d538f799267337feb43fe92689bc5a7f57`, directly from local immutable Git objects. Its eight-file delta matches the focused ownership/repair record. No other agent's runtime code was modified by QA.

- Probe SHA-256: `fab74b03e8639e0fd72992e1655fbba7301ce8bc9096105a1f899ffe0e73f913`; the candidate operator's literal pin matches.
- Operator SHA-256: `feb3f56238215f5bd1b59472613bb95ba16fecf02f0e6de0a1681b5acf23cbbc`.
- Approval ledger SHA-256: `442c28747d2e10f3fb1a607bfc177ff67471ccd4c3a32e9ed68d5575b00af3c4`.
- Cue reader SHA-256: `17cb044caf963d23f932777684a9aa4624ea2868cf76e73634dff51736848279`.

## Independent source assessment

The synchronous observer receives only frozen open/scheduled-close timestamps at the actual session-anchor window entry, after its fixed 45-second timer starts and before the wait. It neither waits for a reader nor restarts the timer. The successful observation still follows the same ten pre-window and six cleanup calls. An observer exception/non-undefined return interrupts the window through the existing report/cleanup path; the bounded promise has a rejection handler for cancellation before the await. Non-anchor modes do not emit a cue.

The operator prepares the observer before setting dispatch state or calling the probe. Preparation requires both private consumed claims to match approval, source and run, with no existing cue/outcome. Emission rechecks the private directory and outcome absence, then uses the existing exclusive/no-follow, owner/mode/link-checked write and file/directory fsync. Its fixed seven-field output contains only binding, timing and the coordination-only marker; no credentials, identities, samples or arbitrary error text are serialized. Duplicate writes fail rather than replace a cue. Pre-dispatch readiness failure reports no managed calls; a window-entry write failure still reaches known-session cleanup.

The reader bounds file reads to 2,048 bytes, checks private directory and regular-file ownership/mode/link shape, refuses symlink opening and checks for a completed outcome. Missing or non-newline-terminated content cannot signal readiness. Complete content must have exactly the allowlisted schema/fields, exact caller-supplied binding, safe-integer timestamps and a 45-second interval containing the observation time. Invalid, stale, unsafe or unavailable evidence stops rather than masquerading as a not-yet-started process. Its open result is a point-in-time coordination observation, not a promise that the window remains open during later browser work.

Direct comparison confirms launcher/private entry, the 120-second watchdog, transport, hook SQL, operator policy and frozen protocol are unchanged. JWT/session/refresh checks, provider request schedule, report authority fields and cleanup logic are unchanged apart from the explicitly bounded observer failure path. No new network route or runtime authority is introduced.

## Evidence reuse and release boundary

Reused TL's recorded twelve passing focused offline tests: eight producer/probe/ledger cases and four reader cases. Their source covers actual-entry timing, cleanup on observer failure, ordinary-mode exclusion, consumed-claim binding, duplicate/outcome rejection, private/link protections, invalid fields and incomplete/stale reader input. The zero-network assertion is present in the probe test. This is reused TL-reported execution evidence, not a QA rerun or a new whole-baseline pass; no separate execution log was supplied in this eight-file candidate. Inspection identified no additional case necessary to resolve a concrete blocker.

QA ran zero tests/provider calls, accessed no passwords or protected ledger contents, created no agents and changed only this review. Existing accepted managed evidence and canonical QA counts remain unchanged. Run12's missing independent source inventory remains missing; the cue cannot repair it retrospectively or establish database provenance, CORE-05, QA-02, runtime clock binding or phone acceptance.

Any future managed proposal still needs its exact source-bound release and fresh one-use approval, successful separate browser-target rehearsal, sufficient measured time for the unchanged query, and actual in-window source comparison plus final report/cleanup reconciliation. The prior consumed approval authorizes no retry. This review releases none.
