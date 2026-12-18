# EXP-01: proposed Mental Performance contracts

Status: **fixtures/contracts only, aligned to frozen TL-02 1.0.0; TL-03 content unavailable**. Current integration base `ce3fffd`; branch `codex/sprint-mental-experts`. See `../experts/FROZEN-1.0.0.md` for current interfaces, mappings and evidence. These files do not deliver EXP-02–08. There are no handlers, persistence, programme assignment rules, UI, integrations or clinical exercises.

The domain-local types live in `imulab-client/lib/mentalPerformanceTypes.ts` and `expertSessionTypes.ts`. Exports ending in `V1` and `frozen-fixtures.ts` implement the frozen shared-boundary shapes; the earlier types and `fixtures.ts` remain explicit legacy/domain-record migration inputs, not canonical public DTOs. Test data lives in `imulab-backend/test/mental` and `test/experts`. They are not imported by application code, shared contracts, providers or seed code. All records and reviewer/rights references are synthetic. Legacy `synthetic_fixture_only` maps to frozen `approvalScope: synthetic`; neither authorizes live publication.

## Entity coverage

| Entity | Meaning and boundary |
| --- | --- |
| MentalFitnessProfile | Athlete-owned preferences, goal IDs and immutable programme-version assignments; private. |
| MentalFitnessGoal | Athlete-owned reference to a versioned goal definition; optional private note; no inferred diagnosis or score. |
| MentalFitnessProgramme | Immutable content version, generic expert association, ordered exact session versions and goal definitions. |
| MentalFitnessSession | Reusable versioned content item, duration/format and optional check-in definition; distinct from a scheduled expert Session. |
| MentalFitnessCompletion | Athlete/assignment/programme/session version plus occurrence and idempotency key; does not complete a booked appointment. |
| MentalFitnessCheckIn | Versioned prompt definition, private responses/notes, optional completion link and correction reference. |

`MentalProgrammeAssignment`, `MentalDataGrant` and `MentalProgressSummary` are supporting proposals. Training/competition references are future hooks only; this change supplies no automatic selection or reassessment. A profile's athlete, goals, assignments, completions and check-ins must agree on ownership; client-supplied IDs never establish it.

## Version and content semantics

- Wire proposal version is `exp-01.v1-proposed`. `revision` is a positive optimistic concurrency token for a record, separate from immutable `content.version`. IDs are opaque; no name, role or permission is encoded in them. Existing account IDs are preserved when TL maps actors.
- Maya is only the display label of synthetic `fixture-expert-001`. All content and schedule references use that generic expert ID. A second unrelated expert proves the model is reusable; neither fixture asserts credentials, rights or availability for a real person.
- Publication requires an approved expert and an exact content version with a reviewer, approval instant, rights reference and appropriate approval scope. Every referenced session, goal definition and check-in definition needs its own approved version. Draft, pending, withdrawn, missing and fixture-only content cannot be selected for live assignment.
- Editing approved content creates a new version; it cannot rewrite an assigned programme or a completion. Withdrawal blocks new access/assignments while retaining minimal version/history references; replacement content is never substituted silently. TL-03 must approve the eventual retirement and retention policy.
- There are no instructional bodies, URLs, scoring thresholds or clinical claims in fixtures. `fixture:` artifact references cannot load content. Definition fixtures contain neutral identifiers and input shapes only; they are not a questionnaire.
- Completion uniqueness is `(athleteId, assignmentId, session.id, session.version, occurrenceKey)`. Same-key/same-payload retry returns the same record without incrementing progress. Same key with changed payload is `IDEMPOTENCY_CONFLICT`. A deliberate repeat uses a new occurrence; programme progress counts distinct required session versions, not raw completion rows.
- A check-in correction creates a linked record instead of changing a historical response. A completion/check-in referencing another athlete or an unassigned session is denied. Empty, unavailable and completed states remain distinct.

## Permission proposal

CORE authenticates the actor. COACH owns grant lifecycle; no parallel consent service is supplied. Frozen `MentalGrantV1` requires one relationship/assignment binding, exact resource/field selection and independent actions. Only the mapped owning athlete subject may approve it. Requested, rejected, revoked, expired, wrong-athlete and wrong-grantee grants provide no access. Frozen validity begins at max(approvedAt, validFrom), ends exclusively at expiresAt, and permits explicit null only with recorded approval. Revocation takes effect on every read, export and future AI input assembly. Cached summaries must be invalidated on revoke/account switch; fixture tests do not prove server or cache enforcement. The earlier permission table below describes intent; frozen selectors and bindings supersede its draft grant vocabulary.

| Reader | Proposed view |
| --- | --- |
| Athlete owner | Own profile/goals/completions/check-ins; no other athlete's data. |
| Coach/expert with exact active `mental.progress_summary` grant | Minimal `MentalProgressSummary` only; no goal notes, check-in responses or free text. |
| Explicit active `mental.check_in_detail` grantee | Only authorized check-in details for the specified athlete/profile; no implicit profile/goal-note or other-stream access. |
| Booked expert, roster coach or paying subscriber without mental grant | Booking logistics or their separately authorized resource only; no mental data. |
| Content reviewer or session admin | Assigned content or logistical operation only; no private mental data through that capability. |
| Anonymous/invalid/expired/revoked session or another athlete | Deny; never trust a requested athlete ID. |

Booking, membership, payment, profile approval and content authorship confer no blood, wearable, plan or mental permission. Summary and detail grants do not confer each other's scopes. Raw responses/free text are excluded from public DTOs, ordinary logs, generic exports and AI context by default. Any future AI purpose needs a separate approved policy; the fixtures deny it even with a summary grant. No emergency/clinical admin override is introduced here.

## Verification and handoff

Run from repository root with Node 24 (native TypeScript stripping):

```sh
node --test imulab-backend/test/mental/*.test.mjs imulab-backend/test/experts/*.test.mjs
```

For a focused strict typecheck, use an installed TypeScript compiler without changing either package:

```sh
node /path/to/typescript/bin/tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --allowImportingTsExtensions --skipLibCheck imulab-client/lib/mentalPerformanceTypes.ts imulab-client/lib/expertSessionTypes.ts imulab-backend/test/mental/*fixtures.ts imulab-backend/test/experts/*fixtures.ts
```

These checks validate types, reference consistency, version isolation, declared permission cases and scheduling fixture invariants. They are not API authorization, persistence, payment or concurrency proofs. See `../experts/EXP-01.md` for booking rules, scenario coverage and TL integration dependencies. Existing audit-reported client baseline errors remain outside this ticket.
