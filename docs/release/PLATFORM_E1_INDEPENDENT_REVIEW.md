# Platform E1 — independent QA mapping and managed evidence protocol

2 October 2026. **REVIEW COMPLETE; E1 NOT PROVEN. No managed calls or runtime changes.**

This review covers bridge-free Supabase identity semantics, not a five-year provider selection. It does not reopen the historical bridge findings corrected at `dfc9108`, amend frozen contracts, accept CORE-05/QA-02, or release provider-specific implementation. The separate CORE harness and actual managed results were not available for independent execution during this review.

## Authority and provenance

- Architecture source: immutable integration `7692b4f95250840ce58c4af13c8b7a69b81268fd`, `PLATFORM_ARCHITECTURE_REVIEW_2026-10-01.md`, SHA-256 `920318c19f018e308422530fa0ebbe1598b0bdaeeddd3ad79e335abdd07854d6`.
- Frozen source: TL-02 1.0.0, `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`. The protocol pins D-02/platform binding, CONTRACTS and final-semantics hashes and verifies unchanged bytes at both commits. D-02 governs provider/session/clock binding; CONTRACTS governs identity/resource/error boundaries; final semantics govern admission-before-revoke versus revoke-before-admission.
- User approval was read from TL's supplied working-tree `PLATFORM_REQUIREMENTS_2026-10-02.md`, SHA-256 `5afce112c631f9b7527a9116e8c9a77a6928caa5f66fbf3c61db52c64954466c`. This closes stated business preferences and permits bounded synthetic evidence work, not a frozen-semantics change or production purchase/deployment. It is a hashed local snapshot, not represented as an immutable integration commit.
- QA branch: `codex/platform-e1-qa`, based on `a66af7694fb44b6dc1262571a5cbac7010ea6b21`. Existing QA branch/history preserved. Edits are confined to `tests/security/platform-e1/**` and this `docs/release/PLATFORM_E1*` artifact.
- Machine-readable protocol: `tests/security/platform-e1/protocol.json`. Nine acceptance groups, **zero executed managed cases**. Five offline protocol-integrity tests pass via `node --test tests/security/platform-e1/protocol.test.mjs`; they are not authentication, SQL or provider proofs.

## Concrete gaps and supported API mapping

### E1-G1 — an online receipt is not transaction-current provider authority

`getUser(jwt)` makes an Auth network request. Current official server-side guidance identifies it as the way to detect server-ended sessions, unlike signature/expiry-only `getClaims`. This supports testing the alternative, not assuming the actual managed deployment has the documented behavior. [getUser API](https://supabase.com/docs/reference/javascript/auth-getuser), [server-side guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide).

The receipt establishes an observation at an earlier point. A five-second age limit does not couple it to subsequent SQL reads, admission or publication. Frozen D-02 explicitly checks provider session existence/subject inside the transaction. **A receipt-only replacement has not established that invariant.** No finite receipt lifetime, repeated online call, asynchronous webhook, app-only tombstone or local fence makes provider logout and application SQL one transaction. Another check can narrow or relocate the race; it cannot eliminate the distinct ordering boundary.

The decisive schedule is successful online verification, pause **before starting the relevant SQL transaction**, provider-only logout acknowledgement, independent `getUser` denial using the original token, then resume admission/publication while the original receipt is still younger than five seconds. A successful post-logout operation using only that receipt is a D-02 failure, not a tolerated cache hit. If no actual application adapter/barrier exists, this result is **BLOCKED**, not a simulated PASS.

This is deliberately different from provider logout after a transaction's provider read or after durable admission. We do not claim the existing SQL bridge supplies distributed atomic logout through COMMIT, that provider logout writes application fences, or that already-admitted work can be recalled. A supported alternative or an explicitly reviewed semantic change is needed; QA cannot waive the difference.

### E1-G2 — original session-start source remains unproven

The reviewed claim reference defines `iat` as token issue time and `session_id` as a session identifier. `amr` is optional method/timestamp information; that reference does not establish a universal immutable session-creation contract across refresh, step-up and every selected flow. The user object defines `last_sign_in_at` for the user's latest sign-in and `created_at` for user creation, not per-device session creation. [JWT claims](https://supabase.com/docs/guides/auth/jwt-fields), [user object](https://supabase.com/docs/guides/auth/users).

Do not substitute refresh `iat`, latest user sign-in, first delayed API activation, browser time, user metadata, or an unproven minimum AMR timestamp for `authenticatedAt`. A1 must retain its original anchor after A1 refresh, later A2 login, MFA step-up and process restart. Initial activity must use that same original anchor. A refreshed token obtained after a long delay cannot revive a session that never reached the API before its idle/absolute deadline.

An observed stable AMR value in one password-login sample would be useful **partial evidence**, not proof of all required semantics. CORE must name the supported trusted field/mechanism, its lifetime/precision guarantees and covered flows. No conclusion that all bridge-free Supabase designs are impossible follows from this gap.

### Other guarantees: what APIs can and cannot establish

| Frozen guarantee | Supported surface / required observation | Limit and disposition |
|---|---|---|
| Credential and subject identity | Configured ES256/JWKS/issuer/audience verification plus explicit `getUser(jwt)` for the same token; match response subject to verified `sub`. | Live sample required. Never accept user-editable metadata, email matching, service authority or request-supplied actor. SQL mapping and resource isolation require the actual application adapter. |
| Local/global provider logout | Use explicit scope with A1/A2 and independent B; probe original unexpired tokens online and refresh separately. | API lifecycle can be observed, but cannot prove SQL ordering. SDK storage clearing or refresh failure alone is insufficient. |
| Twelve-hour absolute / thirty-minute inactivity | Application trusted clock, immutable anchor, persistent session/activity/tombstone, earliest-deadline check before update. | Provider session timeout settings are not a substitute for accepted-application-activity semantics or exact equality denial. Real adapter and anchor evidence still needed. |
| Privileged current MFA | Verified current token/session AAL2 plus live SQL capability and assignment; actual synthetic challenge/verification. | Enrolled factor, `nextLevel`, user metadata or another device's AAL2 is insufficient. Old AAL1 replay must not inherit current user factor enrolment. No new MFA freshness interval is invented. |
| Immediate application revoke | Application logout/tombstone/audit and shared SQL fence commit, fresh current authorization at protected boundaries. | Provider APIs cannot prove serializable SQL ordering, durable rollback, restart or idempotent-replay authorization. Provider cleanup failure must not restore app access. |
| Publication and admitted effects | Final-semantics paired schedules and current result/replay authorization. | Pre-admission app revoke prevents admission/send. Earlier `dispatch_started` may still reach a vendor; later unauthorized publication is denied. No distributed exactly-once or no-send-after-admission promise. |
| Outage/throttle/error handling | Preserve known invalid versus uncertain status; bounded attempts and safe errors. | Auth/JWKS/SQL uncertainty is safe503, not an authorization cache hit or false durable provider revocation. Local fault injection is not managed service-outage evidence. |
| Provider ban/deletion/account shutdown | Operator-only synthetic lifecycle actions; original-token online checks; unaffected B control. | Managed behavior still absent. No implicit remapping or destruction of retained domain history; no runtime admin key. |

Supabase documents explicit `local` and `global` sign-out and warns that revoked-session access tokens remain signature-valid until expiry. Read this together with online session checking, not as a reason to authorize with a stale JWT. [Sign-out scopes](https://supabase.com/docs/guides/auth/signout).

Supabase session timeouts are checked at refresh and its inactivity definition concerns refresh activity. This is not IMULAB's protected-request activity rule. [Session controls](https://supabase.com/docs/guides/auth/sessions).

The MFA API distinguishes current and next assurance; its current reference says the explicit-JWT form performs an online user/factor check while the no-argument form usually uses local session state. Pin the SDK version and actual call mode; never infer assurance from factor enrolment alone. [MFA assurance API](https://supabase.com/docs/reference/javascript/auth-mfa-getauthenticatorassurancelevel).

## Smallest managed adversarial protocol

The JSON contains observations, not executable managed operations or prefilled success flags. Run only after TL's safeguarded bindings are independently attested. No managed credential is needed to read or validate this protocol.

1. **Preflight without email triggers.** Verify the existing approved staging project, fixed Auth/JWKS origins, TLS, algorithm/token configuration, disabled public signup and active no-email hook. Confirm runtime has no broad Auth/admin authority. Missing or changed bindings stop work. The SQL safeguard review below is not evidence that the hook is already installed/enabled.
2. **Minimum fixture inventory.** Two approved synthetic identities A/B; two independently issued device sessions A1/A2 and one B1. Keep credentials request-local/in-memory with persistence, auto-refresh and URL session detection disabled for these probes. Separate operator provisioning/cleanup from the request verifier. Use already approved no-mail provisioning only; no invites, real inbox, SMS or public signup. TOTP seed/QR/code never enters evidence. Destructive groups get fresh sessions rather than borrowing earlier invalid ones.
3. **Run provider observations first.** E1-01/02/04/05/09: authenticated controls, refresh/anchor, assurance, local/global logout and narrowly approved ban/deletion. A provider-only test can pass its recorded API observation without passing the application requirement. Unsupported anchor or unavailable action is BLOCKED. Retain the unchanged SDK and managed version/build evidence where exposed; mark unavailable version information unknown.
4. **Require an actual adapter for SQL claims.** E1-03/06/07/08 observe admission, publication, replay, session/audit/fence state and error mapping on reviewed code. Do not manufacture a bridge-free runtime, use `verified:true`, or replace SQL with a passing model. CORE's test-only harness must expose deterministic barriers without a production route. Until it exists and is reviewed, mark application-dependent observations BLOCKED_NO_APP_ADAPTER.
5. **Boundary timing, not sleeps disguised as exact proof.** For absolute and idle limits, isolate the tested boundary while other deadlines remain valid; check -1ms, equality, +1ms at the actual supported precision. A token-expiry rejection does not prove twelve-hour expiry. Local injected-clock tests are component evidence. End-to-end managed timing requires real aged sessions, fresh valid provider credentials and recorded clock uncertainty; do not shorten project policies, forge timestamps or claim twelve-hour proof from a short run. Activity/refresh distinction must remain observable.
6. **Faults and effects remain bounded.** Use labelled local transport faults for Auth429/5xx/timeouts/malformed responses and SQL failure after a genuine healthy control; do not exhaust provider quotas or cause a managed outage. Unknown verification status maps to503; app-originated throttling429 is a separate contract. Do not map every upstream401/403 to a revoked user: classify known credential denial versus configuration/dependency uncertainty. Honor safe applicable Retry-After/backoff without blindly retrying mutations. Synthetic effect counters only; no vendor calls.
7. **Collect minimal receipts, independently assess, clean up.** Record monotonic barrier order and acknowledgement before resuming; pin provider token aliases without printing tokens. Original versus refreshed tokens must be distinct in memory. Count attempts; a race that exceeds the proposed receipt age is inconclusive for the under-five-second counterexample. Use a preapproved small repeat count, not an unbounded loop. Stop on mail/binding/privilege mismatch. Remove only fixture-owned identities/state through approved APIs and retain sanitized cleanup evidence.

### Required ordering observations

| Schedule | Required interpretation |
|---|---|
| Online success → provider-only logout acknowledged → independent online denial of original token → new SQL transaction/admission using still-young receipt | Decisive stale-receipt counterexample. No independent SQL current-provider guarantee can be inferred from earlier online success. |
| Online success → provider-only logout confirmed → new publication/replay check | Test separately from admission; earlier authorization must not substitute for the required new provider/application boundary. |
| Initial allow → application revoke COMMIT → attempted `dispatch_started` | Admission denied, no network effect; real shared SQL fences must enforce it. |
| `dispatch_started` COMMIT → application revoke COMMIT → possible send | Already-admitted effect may reach vendor; no new admission or unauthorized publication. Ambiguity needs reconciliation, not resend. |
| Application logout COMMIT → provider cleanup fails → refresh/restart/request | Tombstone/fence/audit survive; no restored application access. |

These schedules do not promise recall of already returned bytes, downloaded files or admitted external effects. They also do not quietly replace provider-only logout with application logout to make a race test pass.

## Independent review of the email-denial safeguard

Reviewed local candidate path: `/Users/christymarshall/Desktop/IMULAB_app/docs/technical-lead/sprint/checks/staging-email-denial.sql`.

**Current reviewed SHA-256: `329b1a7827667736f6b70a1ed8a0bb7f91e5996eb56d585d1297131b047fb73c`.** Initial `cacd3c0c7ae8f8277f54e10128f06cbc1f4d1343caf69c83f41985261e6f0679` was reviewed first; the revision adds a precommit catalog assertion rejecting unexpected ACL grantees. Do not treat an unreviewed later edit as covered.

**Disposition: suitable for the already approved, narrowly scoped staging no-email operation, conditional on the preflight/activation checks below. Not approval for a session bridge, managed Auth-schema changes, runtime privilege or provider implementation. QA performed static/source review only.** TL reports one disposable PostgreSQL17.6 group passing constant denial, invoker/path, unrelated/client denial, auth-role no CREATE, duplicate refusal and unexpected-default rollback; those are TL's reported local results, not an independently executed QA managed proof.

Positive findings:

- The hook ignores its input and returns only a constant403 error object, including for SQL NULL because it is not STRICT. No email address, OTP, token or event contents are echoed. No application/provider table or network access occurs in the function.
- SQL-language IMMUTABLE, SECURITY INVOKER and empty fixed search path provide no definer escalation. Only an IMULAB-owned schema/function are created; the separate installation assertion reads catalogs only.
- Creation, revokes, grants and validation are one transaction with bounded installer timeouts. Existing objects cause an error instead of CREATE OR REPLACE/IF NOT EXISTS repair. The new assertion rejects another role's default grant instead of changing global/provider defaults.
- Constant error shape and explicit Auth-role USAGE/EXECUTE without SECURITY DEFINER align with the documented Postgres hook mechanism. Hook errors propagate as errors; a SQL return value is not, by itself, evidence of zero email delivery. [Auth hooks and error handling](https://supabase.com/docs/guides/auth/auth-hooks).

Remaining checks **before activation or any email-triggering managed test**:

1. Exact project/DDL operator/owner and protected bindings must match the approved staging boundary. The project comment is not a technical allowlist. Verify effective role membership/SET/INHERIT/ADMIN paths and no untrusted owner-assumption/schema-CREATE/ALTER path; trusted operator ownership remains inherent.
2. Check effective schema/function ACLs, creator defaults and grant options, not just grantee names. Current assertion allows owner and `supabase_auth_admin` by identity; it does **not** check `privilege_type`/`is_grantable`. A default CREATE-on-schema or grant-option permission to that already-allowed Auth role could survive. Require effective Auth-role USAGE+EXECUTE only, no schema CREATE/delegation; reject/abort unexpected authority rather than repairing global defaults. This is a source-level conditional gap, not an observed grant on the managed project. Normal no-CREATE local proof does not test that adversarial default.
3. Verify the exact function is selected and **enabled** for Send Email and no SMTP fallback/different hook is active. Installation alone does not change Auth hook configuration. Official behavior uses the hook instead of SMTP when enabled; disabling it can restore SMTP handling. [Send Email behavior](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook).
4. Only after those checks, TL's bounded synthetic managed canary must confirm the Auth action returns the intended denial and there is no delivery/fallback. Capture no OTP/payload. This hook does not purport to disable unrelated application mail, SMS or third-party systems. No real addresses, mail credentials or invitation journey are introduced.
5. On uncertainty, stop before fixture creation/email actions. Do not disable a failing hook as recovery while continuing tests. Any rollback of the safeguard requires the approved safe no-email configuration, not merely dropping its function.

No further broad privilege/security change is authorized by this conditional review. If a preflight cannot meet these limits within the already approved boundary, return the concrete mismatch to TL/user rather than broadening authority.

## Evidence handback and exact outstanding list

Return one immutable source/lock identity and sanitized evidence bundle, with case/variant IDs, positive controls, protected binding attestation, provider/API mode/version (or explicit unknown), actual response status/safe error code, ordered barriers, clock source/precision, original-start provenance, application scalar state/effect counters when available, and cleanup receipts. Use per-run synthetic aliases; no raw subjects/emails, tokens or credential hashes, request/response dumps, health data, TOTP material or DSNs. A hash of the redacted artifact may bind evidence, not replace observations.

QA must compare the actual returned observations to the JSON protocol, inspect the harness's real API/SQL/barrier paths, independently check contradictory schedules, and identify PASS/FAIL/BLOCKED/INCONCLUSIVE per variant. It must not accept a top-level `passed:true`, a fixture actor, SDK session clearing, a mock admission, or a five-second receipt as proof. Documentation supports capability claims only. No managed evidence was returned or independently verified in this turn.

Still unsupported/unproven: **(1)** transaction-bound current-provider authority in a receipt-only design; **(2)** a supported immutable per-session original-start source; **(3)** actual managed local/global logout, ban/deletion and same-session MFA lifecycle; **(4)** managed-to-application subject isolation, exact time limits and persistent tombstones; **(5)** real adapter admission/publication/replay/fence and outage behavior; **(6)** active managed mail-denial/binding/effective-privilege and cleanup observations. Source review does not close any of these by itself.

Canonical QA remains untouched: **13 historical pass, A45 open failures, C10 resolved interim fixtures, 300 blocked cases; QA-02 NOT PASSED**. No old bridge rerun, shared/frozen/runtime/migration edit, managed access, provider selection, deployment, credential binding or acceptance occurred. E1 and provider-specific implementation remain held pending actual evidence and the required independent red-team assessment.

## 3 October addendum — final email-safeguard delta

**ACCEPTABLE — narrowly scoped staging safeguard only.** Independently reviewed committed integration `9fdb5a49ffac2ca80d05a5ecb2f18f9e7cbc2311`, not a changing working-tree candidate:

- SQL SHA-256: **`17b40f820992be352c692e4c1f7cd0f245b3e60272f44540a2459c92bf84efcd`**.
- Test SHA-256: `b27a36a74d92675f5cbd48b5a6ba03e85b5a9cb932ccf35e05fde6bdb38578ef`.
- Compared with reviewed `329b1a7…`: the precommit assertion now rejects schema privileges other than USAGE, function privileges other than EXECUTE, and either grant option for the already-allowed `supabase_auth_admin`. Other-grantee rejection remains. This closes the specific source-level allowed-grantee excess identified above; that concern is historical for this exact revision.

The two added cases seed creator defaults granting Auth-role schema CREATE and function EXECUTE WITH GRANT OPTION in separate disposable databases. Each executes the original SQL as a separate non-superuser operator LOGIN, requires P0001, rolls back, and confirms the new schema is absent. Existing positive constant-denial and unrelated/client-denial controls remain. Together with the explicit shared `is_grantable` checks, these are sufficient regression cases for this small correction. Schema USAGE WITH GRANT OPTION is rejected by the same predicate but is not a separately executed case; indirect effective membership is a managed preflight concern, not proven by these tests.

The committed TL evidence `email-denial-local.json` matches both independently calculated hashes and records PostgreSQL17.6, one local test group passed, zero failed. QA reviewed the source, tests and exact evidence binding; **QA did not rerun PostgreSQL or perform any managed action** in this delta. A duplicate run was not needed to assess the bounded change. TL's reported 2 October read-only managed preflight identified project `rmypuzdijophgopiyixy`, operator `postgres`, absent target schema, function defaults limited to public/storage, and no edge into the Auth role. That is reported preflight context, not a fresh QA observation or installation record.

**TL may proceed with the already-approved staging-only installation and binding of this exact constant-denial safeguard**, retaining these execution checks:

1. Reconfirm protected project/operator bindings and relevant defaults/effective owner/member paths before DDL. Do not infer complete transitive safety from the preflight's immediate-edge inventory alone. The planned operator remains trusted; no untrusted role may assume/administer the owner or Auth invoker, replace the hook or obtain schema CREATE. Abort on unexpected state; do not repair provider/global privileges.
2. After install and before any email-triggering action, independently inspect the exact body/hash, owner, SQL language, JSONB signature, IMMUTABLE/SECURITY INVOKER/empty search path and effective ACLs. Auth gets USAGE+EXECUTE only, without CREATE/delegation; PUBLIC/anon/authenticated/unrelated access remains denied. Record transactional success or full rollback, not a partial installation.
3. Verify the exact function is selected and enabled as Send Email in the protected project, with public signup still disabled and no SMTP fallback/different hook. Then run only the already-approved bounded synthetic denial canary and capture sanitized status/no-delivery evidence. Installation alone is not proof that managed email is blocked.
4. If catalog, binding or canary checks fail, stop fixture/email actions. Do not disable/drop the safeguard and continue with SMTP. Preserve a verified no-email configuration under the approved recovery boundary.

No fresh broad approval is needed for this already-approved narrow operation if those checks hold. This is **not** permission for real mail/data, provider-owned schema changes, runtime/admin privilege expansion, new resources or identity implementation. E1 session-start and online-receipt/SQL-ordering gaps, canonical security counts, CORE-05/QA-02 and downstream holds remain unchanged. Only this addendum changed; the prior protocol's source hashes remain historical review provenance.
