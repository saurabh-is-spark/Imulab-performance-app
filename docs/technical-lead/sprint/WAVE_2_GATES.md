# Wave 2 release gates

22 September 2026. **TL-02 is FROZEN, version 1.0.0, at `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.** `TL-02_FREEZE_NOTICE.md` is the exact current dispatch authority. A freeze satisfies only TL-02 dependencies; all other backlog acceptance, external prerequisites and explicit user holds remain.

CORE-04 is ACCEPTED at 65374f6; CORE-05 alone is now released under CORE_05_RELEASE_NOTICE.md. CORE-03 is dependency-ready but reserved for the one bounded Symphony canary and not currently dispatched. COACH-02/EXP-01 final interfaces, LAB-03 alignment, QA-02 selected-adapter preparation and COM-02/03 plus WEAR-02 fixtures/specs are released only within the notice's scope. No other new runtime work is released.

Preparation acceptance update at 07d7da0: all six named preparation submissions are integrated and ACCEPTED within their specification/interface limits. COACH-02 final specifications and EXP-01 final interfaces are now satisfied design prerequisites. This removes those design holds only; CORE-06 and applicable external inputs still block COACH-03 and EXP-02+. COM-02/03 and WEAR-02 parent runtime tickets remain incomplete. See WAVE_2_PREPARATION_REVIEW.md; the only subsequent runtime release is CORE-05 below.

| Ticket/work | Must be accepted before runtime starts |
|---|---|
| CORE-05 | RELEASED: CORE-04 and frozen binding satisfied; local implementation may start. Managed-provider proof still required before acceptance |
| CORE-06 | CORE-05; separate TL release |
| CORE-07 (TL) | CORE-05 and CORE-02; protected integration also needs CORE-06 policy acceptance |
| FE-02 | CORE-07; explicit user hold remains until that acceptance |
| CORE-08/11 | CORE-04/06 |
| CORE-09 | CORE-05 and TL-03 verified identity/email delivery inputs |
| COACH-03 | CORE-04/06 and final COACH-02 |
| LAB-04 | CORE-03/04/06, LAB-03 and TL-03 vendor inputs |
| LAB-05 | CORE-04 and LAB-02/03 |
| WEAR-02 | CORE-04/06, TL-03 and approved Garmin protocol/credentials |
| COM-02 runtime | CORE-04, TL-03 and approved SiS feed/terms |
| COM-03 runtime | CORE-04/06, COM-02 and TL-03 |
| COM-04 / COM-06 | COM-03 + processor sandbox / COM-04 + CORE-06 + TL-02 |
| EXP-02 / EXP-04 | Final EXP-01 + CORE-04/06 + approved content / expert availability respectively |
| EXP-03 / EXP-05 | EXP-02 + CORE-07 / EXP-04 + COACH-03 plus COM-06 for paid/included benefits |
| QA-02 passing integration | CORE-06 and COACH-04; all exact assertions must pass |
| QA-03 / QA-04 | CORE-04 + LAB-04/05 / TL-01 + CORE-02/04 + approved staging access |

All omitted later tickets retain BACKLOG.md dependencies. Fixtures never complete a runtime parent. Vendor products, Garmin, content/bookings and payments stay unavailable until verified inputs and implementation acceptance exist.

Symphony remains accepted only as disabled preparation. One bounded CORE-03 validation-helper canary is nominated, with no router/identity/store/client/config/vendor edits. It still requires scoped credentials, actual isolated runner, GitHub-backed safe canary and exact TL path/test/base approval. General live dispatch requires successful bounded engineering canary review and a subsequent explicit TL activation decision. No autonomous integration/main merge or deployment.
