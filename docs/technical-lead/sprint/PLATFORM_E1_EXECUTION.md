# E1 bounded identity evidence release

8 October execution result: the approved staging Send Email denial hook is now
**ENABLED**, with fresh before/after body/ACL verification and public signup
still disabled. See evidence/platform-e1/email-denial-binding-2026-10-08.json.
Managed email canary and identity lifecycle remain NOT_RUN. CORE's explicit
resumption reached initial inspection then hit execution usage; no candidate
or worktree change, no automatic retry. See BUILD_RESUMPTION_2026-10-08.md.

8 October resumption: BUILD_RESUMPTION_2026-10-08.md records the user's decision
to proceed with Supabase and releases the missing CORE test-only harness. The
historical provider-comparison hold below is superseded; frozen guarantees,
managed security-change holds and actual lifecycle/QA evidence remain required.
Do not restart AWS comparison or repeat accepted safeguard review. No dependent
runtime is released merely by the platform direction.

2 October 2026. Base integration: `7692b4f95250840ce58c4af13c8b7a69b81268fd`.
Authority: [approved requirements](PLATFORM_REQUIREMENTS_2026-10-02.md).
Frozen acceptance baseline: TL-02 1.0.0 at
`8b85aeac9c4516fd1c5d944c69f2667056fc67fb`; no semantic amendment is made here.

## Released work and actual execution

- CORE: review/probe work only in `imulab-backend/test/core/platform-e1/**`.
  No runtime, routers, shared contracts, migrations or provider modifications.
  Preserve held CORE-05 candidate `dfc9108` and branch head `975adda` unchanged.
- QA: independent adversarial protocol and review only in
  `tests/security/platform-e1/**` and `docs/release/PLATFORM_E1*`.
  No runtime or managed changes. Independent evidence is mandatory.
- TL: provider documentation, staging preflight and evidence in TL-owned records;
  reconcile findings and review exact bounded managed operations before execution.
  Existing specialist workflow is sufficient; Symphony is not a dependency.

Both 1 October dispatches failed on account usage before producing evidence
(CORE 31.567 seconds; QA 26.639 seconds). One retry each was dispatched on
2 October. QA confirmed actual start. CORE's retry failed on usage after
17.481 seconds with no assistant output or tool marker; do not call this started.
No further automatic retry, purchase, reset or model change is authorized by
this record. TL can progress evidence/preflight while QA reviews independently.

## Required proof, in order

1. Map each frozen guarantee to a documented supported mechanism. Preserve
   JWT verification, issuer/audience/subject/session binding, provider state,
   immutable session-start age, 12-hour absolute/30-minute inactivity limits,
   application tombstones/fences, MFA and local/global/device logout semantics.
2. Review the distinction between an online provider check and provider-session
   authority inside the business transaction. A receipt valid for five seconds
   is not transaction-current authority. Do not approve caching to hide the gap.
3. Establish a safe managed test boundary: exact existing project, disabled
   signup/Data API, tested no-email safeguard, protected credentials, approved
   immutable harness, synthetic-only account allowlist and cleanup manifest.
4. Execute managed login, online validation, refresh, local/global logout,
   two-device isolation, expired/revoked/malformed credentials and outage/rate-limit
   cases. Prove session-age source across delayed first API use, refresh and MFA.
   Provider-only logout after online check and before admission/publication must
   be examined explicitly. Keep API observation separate from SQL-policy proof.
5. QA independently reproduces outcomes and reviews limitations. Do not turn
   source inspection, test doubles or a successful login into CORE-05 acceptance.
6. If supported Supabase cannot meet the guarantees cleanly, build and test the
   equivalent Cognito design before recommending AWS. No AWS resource creation
   is implied by the existing Supabase staging permission. Present any exact
   additional resource/access operation if a managed Cognito test requires it.

No provider-specific runtime implementation resumes until the final platform
evidence and independent QA/red-team review are recorded. Any proposal changing
frozen semantics requires explicit review; this evidence release cannot amend them.

## Staging preflight — observed 2 October

Read-only dashboard access succeeds for `rmypuzdijophgopiyixy`, `imulab-staging`,
under `jmqomwigqnlmtjjvqwot`, `IMULAB Staging`, Pro. Project is Healthy, Micro,
Frankfurt `eu-central-1`; no repository or migrations are connected/listed.
Authentication → Auth Hooks shows **no hook configured**. This confirms the
mail-denial prerequisite remains unmet; no synthetic identity or auth lifecycle
has been executed by this release. No setting or database object was changed.

The approved resource plan already selects a PostgreSQL Send Email Hook that
refuses delivery without a network/fallback. TL is preparing its exact, narrow
operation for independent review. It must use an IMULAB-owned staging schema,
SECURITY INVOKER, no reads or writes, no credentials, no provider schema changes,
no role creation/BYPASSRLS, and only the documented hook invocation permission.
This safeguard is evidence infrastructure, not identity architecture selection.

Secure fixture credential bindings have not been verified. Do not retrieve
browser cookies/session tokens or print API keys. Provisioner credentials must
remain outside the runtime/probe authority; the probe should receive only its
synthetic account inputs through the approved protected mechanism.

## Acceptance status

E1 managed proof: **NOT RUN**. CORE-05: **NOT ACCEPTED**. Provider decision:
**PENDING EVIDENCE**. E2/E3/E4 business requirements are approved; their technical
validation and actual support quotations remain open. No deployment, new paid
resource, main merge, dependent ticket release or production action follows.

## Review close-out and remaining evidence gates — 2 October

The user requested a finished review and a clear decision, citing credit cost.
No further broad specialist review is needed. The managed evidence prerequisites
remain unmet; no managed experiment has been dispatched.
QA source `fc0a33be18468c6c8a802d0b8438bfe2548be20e` is reviewed and integrated as
`6467b4d`. Its five protocol-integrity checks and three-file ownership gate pass.
These are review/specification acceptance only; all nine managed groups remain
unexecuted. The review independently identifies E1-G1 (provider-check ordering)
and E1-G2 (original session-start provenance).

QA's two mail-safeguard findings were corrected locally. Final SQL SHA-256 is
`17b40f820992be352c692e4c1f7cd0f245b3e60272f44540a2459c92bf84efcd`.
One real PostgreSQL17.6 group passes, including excess schema CREATE and EXECUTE
WITH GRANT OPTION defaults for the otherwise allowed Auth role. Exact final
revision has not received a new independent QA review; preserve that limitation.
No managed hook installation or activation occurred.

The additional managed read-only catalog preflight succeeded: PostgreSQL170006,
operator postgres, new staging-controls schema absent, operator function defaults
confined to public/storage, and no membership edge into supabase_auth_admin shown.
No Auth rows, credentials or passwords were read. The Supabase operator remains
a trusted provisioning identity, not an application runtime role. This metadata
is not a managed hook, effective post-install ACL or identity-lifecycle proof.

The authorized Supabase recovery/support quotation inquiry was submitted and
confirmed in the dashboard, with no attachments or diagnostic access. Its exact
requirements and confirmation are preserved in PLATFORM_SUPABASE_RECOVERY_QUERY.md
and evidence/platform-e1/recovery-query-submission.json. A quotation is not yet
received. Independent operations-provider and AWS-specific quota/support quotes
have not been obtained; do not report them as complete.

Provider-specific implementation, CORE-05 acceptance and dependent runtime stay
held. The close-out decision is PLATFORM_DECISION_CLOSEOUT_2026-10-02.md.
