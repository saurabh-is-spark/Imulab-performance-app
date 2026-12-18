# CORE-08 groundwork: profile-save request validation

30 October 2026. Candidate for CORE -> QA -> TL review. Not CORE-08 completion and not an athlete-facing capability.

`validateProfileSave(body, { now })` in `src/validation/profileSave.mjs` validates an already parsed `{ expectedVersion, profile }` body using the accepted CORE-03 validator. It returns the original value or throws the fixed `RequestBodyError` (400 `VALIDATION_FAILED`). No route, storage, session, authorization, dependency, shared file or frozen contract is changed.

## Decisions for TL

- Fields mirror `ClientOnboardingProfile`. Excluded until a server contract is decided: `femaleHealth`, `wearablePreferences`, deprecated `age`.
- Server-owned `clientId`, `createdAt`, `updatedAt`, `completedAt` are rejected in the body. The caller must take identity from the authenticated session, never the body.
- `expectedVersion` is an integer from 0 to 2147483647; 0 means no saved profile. Stale-version handling belongs to the repository revision check, not this module.
- Limits (height 50 to 260 cm, weight 20 to 400 kg, list sizes, text lengths) and the rule that `dietStyleOther` needs `dietStyle` of `other` are proposals, not clinical or frozen facts.
- Date of birth must be a real calendar date from 1900-01-01 up to today.

## Evidence

```sh
node --check imulab-backend/src/validation/profileSave.mjs
node --test imulab-backend/test/core/request-validation/profile-save.test.mjs
```

8 of 8 synthetic checks pass. The existing validator suite was not rerun because its files are unchanged. Remaining before CORE-08: CORE-06 resource policy, route adoption, persistence, and the client call under FE-03.
