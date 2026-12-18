# QA: bounded application-session operator package

12 October 2026. **ACCEPTED for local preparation/integration only; MANAGED RELEASE HELD.** Reviewed clean CORE `a51ef06a5c7d9c5eaf1ff730012adea6524b26ef` under `abd926e` / `44e04fa`, including the entire 15-file delta and actual imported primitives. No additional blocking source defect was found within this bounded review. The disclosed missing independent provider-cleanup path remains real: `cleanupReady` cannot yet truthfully be asserted. This report grants no execution or secret-entry authority and does not accept whole CORE-05/QA-02, profile/API or phone gates.

QA inspected CORE's checkout without merging or editing it. Only this report and one QA-owned regression are added. No managed service call, password entry, dashboard change, claim/approval creation, new agent/resource, dependency installation or broad baseline rerun occurred. A public official documentation page was read to assess TL's separate contingency proposal; that is not a managed-project observation.

## Source findings and acceptance boundaries

- **Pins/import closure:** `inspectSource()` succeeds on the clean candidate. Its baseline ancestry/runtime comparison preserves accepted `ed1ef4b` application bytes; `src/`, package.json and package-lock.json are unchanged. A recursive inspection of the operator/worker's 41 local ESM imports found no file outside the hashed source/package trees. SQL migrations, hook verification SQL, transitive platform/application-install helpers, external pg dependency trees, jose, Node, fixed configuration/CA and DTO contract are covered by the inspected manifest or explicit pins. All 13 handoff file hashes match actual bytes. Final integration changes the commit/tree manifest and must be freshly pinned; this candidate manifest is not an approval.
- **One-use/private boundary:** the new scope and private ledger cannot substitute for the consumed direct approval. Claim/retirement precede private input; validation repeats after input. The additive two-field form preserves the owner-only and three-field entry points, validation/deadlines and terminal cleanup. Only the parent receives owner credentials; strict FD3 packets reject an owner field, while FD4 only accepts bounded validated backend tuples. Allowlisted output cannot forward arbitrary SQL/provider errors. Successful child evidence is still only `OBSERVED_PENDING_OPERATOR`, with explicit unobserved provider/hook inventory fields.
- **Native accounting:** managed construction calls the actual factory/provider without an injected transport. `guardHttps` wraps the same native `https.request` entry used by password login and the accepted adapter. Counting occurs before forwarding, including attempts whose acknowledgement is lost. Endpoint/TLS target and finite aggregate/per-kind limits fail closed; there is no global endpoint, second login, second logout, transport fallback or outer retry. Parent owner queries are separately counted; `checkedOwner` itself makes no hidden SQL identity query. Physical child connections are counted before pg dispatch, including failure.
- **Signed anchor/expiry:** standalone accepted signature verification uses a database-bound clock and enforces the accepted issuer/subject/session/token-lifetime rules. `runSchedule` compares the signed original anchor with durable rows and computes each returned expiry from the pre-request activity/anchor/token deadline, including reconstruction. Exact three DTO projections are checked; renewal cannot substitute a later expiry. This is composition evidence, not a new proof of every idle/absolute-limit schedule; accepted component/provider evidence is reused.
- **Deadlines/uncertainty:** the parent uses 90s work, a separate at-most30s containment signal and a120s total/final elapsed-time check. Owner queries retain the reviewed signal-aware 3s bound; signals interrupt work without consuming the independent cleanup signal. The child receives remaining time, reserves15s for conditional provider cleanup, bounds SQL/HTTP/pool work and applies a monotonic dispatch deadline. Parent reaping and parent-owned socket removal cover child failure. Unknown activation is sampled before conditional cleanup; unverified/lost credentials, unavailable state, a revoked row or any possibly attempted logout remain reconciliation-required, never a repeated signout. Runtime mutation/unknown COMMIT triggers fresh-owner containment; metadata or denial failure cannot produce a successful result. Hard host loss, unavailable independent recovery and timer scheduling are not guarantees of automatic cleanup.
- **Safe inventory:** read-only SQL exposes selected counts, synthetic session timestamps/state, role attributes and retained-data checks, not passwords, verifiers, bearer tokens or refresh tokens. It explicitly requires dashboard evidence for hook disablement and acknowledged ALTER plus fresh-denial evidence for password clearing. Existing binding/history and operation/audit/tombstone evidence remain retained. The normal final inventory must be newly observed; local stand-ins and the earlier direct-run inventory do not supply it. The unnecessary legacy-router patch remains unapplied.

## Independent changed-boundary check

The distinct check exercises native adapter composition beneath the new guard, rather than repeating the existing provider suite or CORE's synthetic transport schedule. It uses a synthetic token-shaped value and an intercepted native request function, with the external-network guard active. Actual login parser and actual provider native-transport code share one dispatch budget. After one successful login/user check, a logout is forwarded but loses its acknowledgement; another logout and another login cannot reach the intercepted native entry. An expired subsequent user check is also refused. No TLS connection or signature verification is claimed by this test.

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE05_APPLICATION_MANAGED_ROOT=/Users/christymarshall/.codex/worktrees/99f4/IMULAB_app \
node --test tests/security/platform-e1/review-a51ef06.test.mjs
```

Result: **1 passed / 0 failed, no skips/cancellations, 68.196625ms** (leaf3.459209ms). Three intercepted native dispatches: login1/user1/logout1; repeated/expired attempts add no dispatch. External network attempts0. No disposable PostgreSQL, provider session, ledger, process or socket was created by this check. Native interception is restored in finally. Test SHA-256: `ec877b87aa2b4e0cb0c92600aad71a12fb52aba21d4eb15d629aaf19cdfc549d`.

The independent read-only manifest/import/hash checks and candidate diff whitespace check also pass. These checks do not execute an operator approval, exercise the complete parent against managed SQL, or expand the reused evidence's scope.

## Reused focused evidence and request envelope

Reviewed CORE's actual tests/fixtures and reused its **15 distinct passing tests accumulated across focused runs**, not a new whole-suite claim. The initial seven checks passed7/7 (1942.291584ms). Subsequent failure-path/parser/denial/physical-budget checks and the actual private child exchange passed; the child fixture's earlier macOS environment failure was corrected to use the existing host guard. Disk exhaustion stopped two SQL cases before assertions. After TL's repository/disk recovery, only the two blocked SQL cases and changed preflight/cancellation cases ran:4/4 (2557.087375ms); amended preflight negatives then passed1/1 (85.974042ms). Those resumed databases/private sockets were removed with zero external attempts. QA did not rerun these already-passing cases.

The local equivalent schedule observed **23 Auth HTTPS dispatches**: login1/JWKS3/current-user18/local-logout1, with five private HTTP requests and three own-session operations. This correctly includes the extra standalone verifier. Enforced Auth caps are26 total and1/4/20/1 by endpoint, HTTP6, child SQL520 and child physical connects8; parent provisioning/cleanup each cap40 SQL dispatches, giving600 total. Two owner connects plus one denial add at most3 physical attempts (11 total versus approval ceiling12). Multi-statement driver calls count as one query, not one SQL statement. The local SQL311/one-connection observation does not measure managed observation queries or separate pools. No managed counts are asserted.

Normal manual stages remain outside machine timers/Auth caps: two hook setting changes and six read-only script submissions, plus prerequisite/confirmation views. Browser background traffic is not machine-capped. Missing child output leaves actual child counts unknown, not zero. Extra recovery calls/actions need their own explicit bounded scope.

## Managed release holds and proposed contingency

The package has no independently verified way to remove provider sessions when login created a session but its token was lost, or local logout lacks acknowledgement. SQL containment and hook disablement do not prove provider absence. Do not set `cleanupReady:true`, release a launcher, collect secrets or execute this candidate on the strength of local acceptance. Final clean integration/source pins, one-use approval, real preflight/safeguard/operator access observations, and independent post-cleanup inventory remain required.

**TL's separately authorized fresh-login/global-signout direction is reasonable to prepare, not built, verified or authorized here.** Reuse accepted same-project run8 evidence (`a776790089e0810e1d5a5b4c11553259e01d8cef`, `E1_RUN8_RESULT.md`): its bounded global logout denied both A sessions while B remained online-valid before cleanup. That historical observation is not a current inventory or a released recovery command. Official documentation describes global signout as affecting all sessions for that user and warns that already-issued access tokens can remain valid until expiry. Do not equate provider session removal with immediate cryptographic JWT invalidity. [Supabase signout scopes](https://supabase.com/docs/guides/auth/signout).

Before this direction can discharge the hold, separately review/pin the actual protocol or helper and obtain specific user approval for it:

1. Preserve the failed application's consumed ledger/result; stop its child, contain runtime credentials and confirm hook-disabled state first. Independently inventory residual sessions and confirm A is exclusively reserved, with no legitimate unrelated A devices/users affected. No B signout, account deletion, provider-table mutation, password reset or rerun of the application proof is implied.
2. Authorize at most one fresh A login solely for one explicit global signout, with exact project/subject checks, private custody and a distinct finite dispatch/time/action envelope. Account for any verifier/JWKS/current-user/inventory requests, not merely the two mutations. The existing application's guard intentionally rejects global logout and its consumed scope cannot be extended silently.
3. With the hook disabled, a recovery login cannot assume the application's required custom original-anchor claim exists. Review the recovery identity/token check accordingly; do not weaken the accepted application verifier or reopen hook-enabled application dispatch for cleanup.
4. Establish how the independent executor remains usable when the original child/local network is unavailable. If this recovery login or global logout is itself uncertain, stop and inventory/reconcile; never automatically repeat it. Independent zero-A-session evidence, hook-disabled/runtime-contained evidence and retained application-state inventory are required. Do not claim a local tombstone if one was not observed, erase history, convert the failed proof to success, or infer immediate expiry of all JWTs.

These are prerequisites for a future narrow cleanup package/approval, not a new implementation grant. The current missing cleanup evidence remains missing.

## Exact candidate manifest

Generated read-only from clean CORE HEAD; no configuration value or credential was printed:

| Manifest field | Value |
| --- | --- |
| commit | `a51ef06a5c7d9c5eaf1ff730012adea6524b26ef` |
| filesSha256 | `e776cbff13f177932027cdc7f42002251ecd2501c0d817a5cd1fdd194757874f` |
| dependenciesSha256 | `210f7528bbe05100a572f0816a3b4a2cd6be7c625daf79cd6dd8a1913b443ac5` |
| nodeSha256 | `aed3321cf1a2ad333514339e8f7fc58a01ed9b6ac0d1325cd052260004928287` |
| nodeVersion | `v24.13.0` |
| packageSha256 | `aff8f9d92bc940fc82532781ace17379d9b56c4bbe513e35394609f681150283` |
| configurationSha256 | `202683b0efbee36fa3dbeb72ca0a5c19a88a200fd26aa5205469d43b3bd46873` |
| contractSha256 | `741994ba3c88d95074ca99158b8e5744f3123efef9fc54d467f1fc9bfffe5962` |

Actual changed-file SHA-256 pins, relative to `imulab-backend/test/core/sessions/application-managed/`:

| File | SHA-256 |
| --- | --- |
| `../../platform-e1/terminal-input.mjs` | `02421fd33493c4a845ae13846beaa49c9d705f995952641183125e2a72662b3a` |
| `../APPLICATION-MANAGED-PROPOSAL.md` | `27e55bef2ea5348dff840b3c62e91b8f0a1794a343f5031a5f2e3d7a0325f283` |
| `HANDOFF.md` | `c22ec565b33cac0cdc3f71106e81f2e8c49bb8cb6c5a9a2a038f81c606a85172` |
| `child-fixture.mjs` | `d1b5b8b372c58d2767da548b4cf1b7b4953c4bcbaeef3a7123f32c8eea4ad5f9` |
| `database.mjs` | `1afcdb2f8c8e2de45c17b59327114fd79d3560cac3dbcb27a270424dd4f67578` |
| `dispatch.mjs` | `0158eb6779bbaaaf32e3576639fc4d414e6df03dd5698aafaa64f3aba74803e2` |
| `execute.mjs` | `e284d0d57c84473b7c4fe2dd7a42467acff61b2f4a7c96b016b68577231b9511` |
| `inventory.sql` | `b95f2e94502caf514b0ef198b05459222e70fde1f968ebce32cdf7be49ce6ef0` |
| `local-resources.mjs` | `96c00939b9e5f8f33a7666d94c29bf7ef0dd2947f03507b2d55730383c626510` |
| `operator.mjs` | `4cefd19b7ffbc44b9773fd265f2f4f9fabf699567cbb3de7c8ca43ed67f32fd5` |
| `package.test.mjs` | `0e88d6228f594c58815ccf190568d4bfbc782f31d2bd19457381836afea37da8` |
| `policy.mjs` | `e8779432db24859dc0d32a1c38c0ce0497468b6cbd36d5b744f3da9814c07cd5` |
| `schedule.mjs` | `5113ee807a2334267e60e1e55cf61069620658f9bbecbcbbe18c5e3c0a5204ea` |
| `terminal-fixture.py` | `3f2eeff48e4bf5b12b200d176801c3f9913e7153f9e1810b2e992e063d9c846b` |
| `worker.mjs` | `e5a849b5c23f4ad0b028be7d474c1c8a648df3c7c95388febde2ddff42f39bd0` |
