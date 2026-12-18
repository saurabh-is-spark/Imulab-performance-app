# FE-T01 — Garmin onboarding truthfulness

Status: **ACCEPTED — integrated**.

User-authorized supplementary fix, 18 September 2026. This is a bounded addition to the sprint dispatch, not an amendment to the accepted backlog or permission to start FE-02.

Owner: ATHLETE (`IMULAB – ATHLETE`, `codex/sprint-athlete`). Integration owner: TL. Assigned file: `imulab-client/app/(protected)/(client)/onboarding.tsx`, already ATHLETE-owned in OWNERSHIP.md.

## Problem

Onboarding says “You can link Garmin…” and offers “Garmin Connect” as though currently available. Accepted WEAR-01 and TL shared safeguards deliberately reject Garmin connection pending verified provider access. Nearby sharing/timing/confirmation copy must agree with that unavailable state.

## Acceptance

- State clearly that Garmin integration is pending/coming soon; no present connection promise.
- Preserve Garmin's future onboarding identity/path without fake connection success.
- Provider selection, setup timing, sharing and final summaries must remain truthful for Garmin-only, mixed-provider and previously saved Garmin preferences.
- Avoid trapping onboarding or silently erasing existing preferences. Native provider behavior remains as before.
- No shared-provider, contract, trusted-session or Garmin activation changes.
- Focused lint and client typecheck pass; inspect affected choice/summary/legacy states. Native rendering remains a release check.

## Dispatch and holds

ATHLETE was instructed to make a scoped commit after clean synchronization with integration `d37de83`. TL will check ownership, review the diff and integrate only this supplementary fix. It may proceed independently because the capability is already known to be unavailable; no new session or transport contract is required.

**FE-02 remains blocked until CORE-07 is accepted. TL-02 remains NOT_FROZEN. Production and real Garmin lifecycle remain disabled. Main must not change.**

## Completion

Integrated source commit: `2dd1cf73589a2079f34609b676691ae15afd577c`.

Garmin is now labelled “integration pending”; provider choice records future interest only. Sharing copy explicitly says it neither connects nor authorizes Garmin. Setup and final summaries show pending for Garmin-only preferences and retain a pending note for mixed selections. The conditional privacy explanation no longer presents Garmin as currently connectable. Existing provider IDs, saved preferences, validation, native-provider behavior and connection safeguards are preserved; a future Garmin connection still requires its own permission step.

ATHLETE performed a read-only scope review. Automatic approval review rejected its proposed broader branch merge because direct authorization in that specialist task covered FE-01. That merge was not retried. ATHLETE then hit its usage limit while preparing a read-only patch. TL completed only the directly user-authorized single-file correction on integration; ownership remains ATHLETE. No broader branch synchronization or feature work was performed.

Verification: focused onboarding ESLint passes with zero warnings/errors; full client `tsc --noEmit` passes; whitespace passes; canonical ATHLETE ownership gate passes for the single changed source file. Source review covers new/previously saved Garmin-only choices, mixed native/Garmin choices, native-only choices and “not now”; no stored preference is removed. Native rendering remains unverified and a release check. FE-02 remains blocked until CORE-07. Main and production configuration are unchanged.
