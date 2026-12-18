# CORE E1 harness candidate review

9 October 2026. Original candidate: `14f5c87e15ce87b1e374425cb25f791c37617cfb`, parent integration `7a38992d20b3060d0cd09ad97bbcf1eec5d5398f`.

## Disposition

**ACCEPTED FOR TEST-ONLY INTEGRATION**, corrected source `001bf2766cc6505e8a1db5b09f7048d5aa3be38a`. Integration snapshot `89f39f0a44b6f6709460ad4bfbc9a807acaaddd2`. This does not release managed execution or accept CORE-05.

CORE's original four files at `14f5c87` remain preserved. QA's original review `9afa54b` found three P2 issues; the seven-addition/three-removal correction is independently cleared by `e2073dc`. All eight unchanged QA probe groups pass on the corrected source. Original findings remain available rather than being overwritten.

TL ran all 15 existing tests on the corrected integration checkout: 15 pass, 0 fail. This is repeatability of the owner's suite, distinct from QA's independently designed eight groups and from provider compatibility. CORE's four-file ownership gate and QA's six-file ownership gate pass. All ten integrated files are byte-identical to their reviewed sources. The five frozen-protocol tests also pass. Main remains `a6f4acf9d9e49ba9ba23afc608fbeafdf6f252fe`; runtime, shared contracts and migrations are unchanged.

QA source mapping: `9afa54b` was cherry-picked as `cfc2cec`; `e2073dc` as `89f39f0`. The CORE corrected history was fast-forwarded intact. Original local observations are in `evidence/core-e1-harness-2026-10-09/summary.json`; corrected integration evidence is in `integration.json`. Neither is managed evidence.

## Useful preparation

The candidate provides supported-API probe sequencing for login, online user checks, refresh and local/global logout across two identities and two sessions for one identity. It uses injected transport and protected-binding interfaces; default executable invocation makes no calls. It bounds requests, response bodies and timeouts, rejects broad keys, validates signed synthetic JWTs, redacts outputs and records uncertain cleanup. It never declares CORE-05 accepted.

The absence of a protected operator binding, executable managed release/cleanup procedure and final CORE handoff remains material. Do not mark those pieces complete because the exported probe function is available.

## Provider documentation cross-check

The current [Supabase advanced guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide) identifies `getUser()` as the server check for a session ended remotely, while signature/expiry verification alone cannot detect that state. This supports the candidate's choice of online user observation; it is not actual staging evidence.

The [JWT claims reference](https://supabase.com/docs/guides/auth/jwt-fields) describes `iat` as token issue time and `amr` as authentication method entries. This reference does not establish the immutable original-session-start guarantee required by our frozen contract. The candidate appropriately leaves that proof blocked instead of treating refresh issue time or an unchanged example AMR as sufficient.

TL inference: an online provider observation is made at a point in time. These documents do not establish its atomicity with a later IMULAB business transaction. The existing transaction-current requirement therefore remains an explicit technical gap for CORE/TL/QA review. No frozen semantics, immediate application revocation guarantee or subject isolation is weakened by this candidate or note.

## Remaining acceptance

Independent offline review is complete. The next uncompleted technical deliverable is a protected operator binding and fixed-origin transport with exact project, fixture, source and approval attestation. It must include dedicated-account/device inventory and independent cleanup/reconciliation receipts. Preflight booleans alone are not those observations. Then TL may release the bounded managed canary and lifecycle run within the already approved synthetic staging boundary.

The staging mail-denial hook is enabled, but actual no-email canary execution remains NOT_RUN. Managed login/refresh/logout/failure and device isolation remain unexecuted. Original-session-start provenance and transaction-current provider authority remain explicit technical gaps. CORE-06/07 and FE-02 are not released by offline success. No extra provider selection or repeat baseline spending approval is requested.

## QA findings and bounded TL correction scope

QA independently reproduced three P2 issues against `14f5c87`: a programmatic non-string sourceCommit can leak its JSON representation; unexpected success during the negative refresh probe leaves an untracked session without flagging reconciliation; and generic invalid-token cleanup responses can be mistaken for confirmed session termination. No P0/P1 exploit or managed execution is claimed.

Under TL's ownership reassignment authority, temporary edit custody is limited to `imulab-backend/test/core/platform-e1/probe.mjs` on `codex/sprint-core-e1` for those three corrections after the CORE usage failure. All other CORE files, runtime, shared contracts, migrations and managed settings remain unchanged. Preserve `14f5c87` and QA's original findings. Rerun unchanged QA assertions against the corrected immutable candidate, then obtain the independent delta disposition. This is not a broad feature reassignment or a managed execution release.

Corrected candidate: `001bf2766cc6505e8a1db5b09f7048d5aa3be38a`. Only probe.mjs changed, seven additions and three removals. The 15 existing tests pass again. QA original findings are preserved at `9afa54b`; independent delta review `e2073dc` passes all eight unchanged groups. The temporary TL correction scope is now closed. No further CORE edit custody is implied.

## Protected operator follow-through

The user's next explicit instruction released the remaining bounded operator
implementation. CORE delivered `c52215af097887f7bf191633e3be45a81d6610b9`; TL
integrated it as `00b267521e55ad5316789e799c1c363fb00f0c78` after independent
review. Twelve focused tests pass on integration. Four independent offline groups
and one selected integration smoke pass. The original probe remains unchanged.
A precommit debug-logging disclosure reproduced with synthetic markers and blocked
network is closed by the final guard and child-process checks. No real credential
was used. See `evidence/core-e1-harness-2026-10-09/operator-integration.json`.

This closes the missing operator entry point and fixed-origin transport code.
It does not supply a trusted secret-bearing launcher, prove actual receipt facts,
execute a canary, inventory managed sessions or accept CORE-05. Current dashboard
access observations and its action-control failure are preserved separately in
`evidence/platform-e1/managed-execution-2026-10-09.json`.

## Fresh managed safeguard observation

The 9 October SQL Editor export at
`evidence/platform-e1/email-preflight-managed-2026-10-09.json` independently
matches the approved constant denial body and ACLs. Provider postgres and
supabase_admin effective powers are distinguished from application permissions;
no PUBLIC/anon/authenticated/service_role access was observed.

One dashboard invitation to the dedicated synthetic .invalid address reached
Auth and returned gateway403. Exact Auth error and residual inventory are still
unverified, so no no-delivery receipt is released. No retry or lifecycle login
was attempted. CORE's necessary test-only launcher is now in progress under the
same bounded authorisation; it must not manufacture these managed receipts.

## Managed canary and executable launcher follow-through

The previously unresolved invitation cause is now observed: managed Auth returned
403 with the exact constant-denial message at15:13:45 London time. Screenshot
and exact UI text are preserved in evidence/platform-e1. The completed exact-email
Users filter shows no matching account; no SQL session inventory is claimed. QA
accepted the limited historical observation at2a30581, integrated7746683. Fresh run receipts remain
necessary, and this old event must not be re-dated.

CORE launcher b6d3aca is accepted for test-only integration at029aca3. TL source
review,22 executed focused tests,3 additional adversarial groups, byte comparison,
clean-host check and committed manifest pass. See launcher-integration.json.
The separate review subagent hit usage and did not deliver completed acceptance.
No managed lifecycle execution or CORE-05 acceptance follows. The next required
input is user-entered credentials for the two dedicated synthetic staging users;
no password is requested in chat.
