# COACH starting-scope handoff

Current follow-up: **COACH-02 final frozen-contract/fixture alignment**, dispatched 21 September 2026 after TL-02 `1.0.0` freeze. The branch cleanly fast-forwarded from `867fc36` to dispatch `ce3fffd`. Current evidence and the selected-adapter handoff are in `imulab-backend/test/coach/COACH-02-FROZEN.md`; the earlier NOT_FROZEN statements below are historical.

Added frozen fixture consumption, an independent four-scope matrix, actor/state/selector fixtures and twelve specification checks. The checks preserve central stopSharing/expiry/observation/plan-response resolutions, including athlete self authority after sharing revoke and the durable dispatch-admission boundary. Historical draft inputs are marked superseded; the existing fixture-check command includes the frozen checks. No application source, shared contract, migration, dependency or runtime adapter changed in this follow-up. COACH-03 remains held for accepted CORE-04/06 and final COACH-02 acceptance.

Narrow TL review correction after `f65f6ed`: `coach-read-does-not-send` now references the successful `coach-plans-send-approved` specification. The same coach and reviewed safe draft plan are used in both, with a fresh explicit athlete send-grant approval only in the positive. A new integrity test first reproduced the former `plans.read` control mismatch, then passed with the `plans.send` control. Counts are 60 shared plus 52 owned = 112 COACH specifications; all remain `BLOCKED_DRIVER_BINDING`.

Branch: `codex/sprint-coach-plans`. Application base: `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`. Completed 18 September 2026. Canonical sprint/audit documents were read from the original checkout; all edits are in this isolated worktree. Shared files and other owners' runtime files are unchanged.

## COACH-01 acceptance

- Roster avatars render local name initials for active clients and pending invitations. The roster does not consume remote profile avatar URLs, derive URLs from emails, or make avatar image requests. Existing invitation preview images are separate and unchanged.
- Empty dashboard inputs remain empty: no synthetic tasks, clients, panel IDs, timestamps, names or fallback navigation. Task queues show zero counts and an empty message; recent clients show an empty card. Existing result/plan/retest task derivation remains intact for supplied data.
- Roster distinguishes an empty account from a filter with no matches.
- Removed the undefined `TrendPoint` cast. `getMarkerTrendData` supplies the inferred result type; no shared type or LAB helper edit was required.

## Changed files

- `imulab-client/app/(protected)/(partner)/index.tsx`: removes invented tasks/clients, adds empty messages, removes their fallback navigation.
- `imulab-client/app/(protected)/(partner)/clients/index.tsx`: local initials and accurate empty roster text.
- `imulab-client/app/(protected)/(partner)/clients/client-results.tsx`: removes the undefined trend type assertion.
- `imulab-client/test/coach/check-ui.mjs`: executes the two screen functions with synthetic API responses and stubbed hooks/native components; checks empty/populated lists and tasks, navigation, initials and absence of avatar image nodes.
- `imulab-client/test/coach/HANDOFF.md`: this handoff and validation record.
- `imulab-backend/test/coach/COACH-02.md`: proposed relationship/grant states, actors, independent scopes, expiry/revoke rules and shared integration requests.
- `imulab-backend/test/coach/grants.fixtures.mjs`: 70 read expectations, 25 mutation expectations and five revoke/cache steps using synthetic identifiers.
- `imulab-backend/test/coach/check-fixtures.mjs`: dependency-free fixture integrity/coverage checks.
- `imulab-backend/test/coach/TL-02-REVIEW.md`: conditional agreement with draft `0.1.0-draft.1` and four precise issues for freeze.

## Verification

Run from repository root with the existing client dependencies installed:

```sh
node imulab-client/test/coach/check-ui.mjs
node imulab-backend/test/coach/check-fixtures.mjs
node --check imulab-backend/test/coach/grants.fixtures.mjs
node --check imulab-backend/test/coach/check-fixtures.mjs
git diff --check
```

All passed. The UI check verifies loaded empty and populated screens, including an input avatar URL containing synthetic email data that must never become an image request. It does not mount a native application, exercise native layout, or prove HTTP/server behavior. The consent check validates portable expectations and their internal consistency, not runtime authorization. No vendor services, accounts, network calls or messages were used.

Focused ESLint from `imulab-client` passed with zero errors and one existing warning (`privacyGateAcknowledged`, `clients/client-results.tsx:143`). Command:

```sh
./node_modules/.bin/eslint 'app/(protected)/(partner)/index.tsx' 'app/(protected)/(partner)/clients/index.tsx' 'app/(protected)/(partner)/clients/client-results.tsx' test/coach/check-ui.mjs
./node_modules/.bin/tsc --noEmit --incremental false
```

The typecheck now reports only the two audited LAB-owned TS1117 errors: duplicate property in `app/(protected)/(client)/panel/[id].tsx:1535` and `lib/markerSystems.ts:109`. The coach error is gone. Existing installed dependencies were temporarily linked for these checks; no manifest, lockfile or dependency change is included.

## Remaining integration dependency

COACH-02 is fixture/spec work only. TL-02 remains NOT FROZEN; trusted identity/store decisions, shared DTO/provider/router integration, migrations and actual grant enforcement await the accepted baseline and subsequent ticket dispatch. Existing provider-level mock/hybrid fallback behavior remains TL-owned; this change removes screen-level fallback records only.

The draft.1 conditional review is retained in `imulab-backend/test/coach/TL-02-REVIEW.md`. Its four policy questions are resolved by the draft.2 review below. No relationship or plan persistence is included.

## Draft.2 review follow-up

TL accepted the initial scope at `8b41714` and reported passing central typecheck/UI/fixture checks. The earlier local typecheck record above remains historical evidence from the isolated application baseline, not a claim that those LAB errors still exist in integration.

Reviewed the exact candidate `0.1.0-draft.2` at `b93b28f`, including reconciliation and both shared fixture JSON files. **COACH acknowledges its provider-neutral identifiers, policy and transaction semantics.** Relationship/grant binding, lossless observation selectors, atomic narrowing/stopSharing, immutable content identity and revocation projection resolve all four prior policy issues.

The owned review records required fixture vocabulary/expiry/selector adapters and remaining coverage for overlapping-grant stopSharing/revoke, explicit expiry and exact observation mapping, and authorized plan response/projection with revocation races. These are fixture/driver acceptance work, not remaining objections to the specified policy. Shared JSON parses with matching draft.2 versions, NOT_FROZEN status, 37 original expectations and 45 uniquely identified supplemental cases. No runtime enforcement test was run or claimed for this documentation-only follow-up.

Only this handoff and `imulab-backend/test/coach/TL-02-REVIEW.md` change in the follow-up. Application code, existing fixtures, shared documents/contracts and dependencies stay untouched. COACH-03 remains blocked on TL-02 freeze, CORE-04/06 and an explicit downstream dispatch.
