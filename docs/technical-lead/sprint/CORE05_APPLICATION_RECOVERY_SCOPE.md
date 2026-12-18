# Local preparation of reserved-account recovery

12 October 2026. TL grants one narrow local implementation following the user's
continued authorization. Primary package CORE a51ef06 and QA 876687a are accepted
for local preparation only. QA considers the documented global-signout recovery
direction reasonable to prepare, subject to the boundaries below. This grant
authorizes no managed request, new credential, execution window or secret entry.

## Purpose and scope

Prepare the smallest separate operator command to reconcile residual provider
sessions after the primary application check fails or loses its token. This is
failure containment, never another application proof or an automatic fallback.
Reuse accepted run8 global-signout behavior; do not rerun that provider schedule.
Supabase remains selected and frozen domain/runtime semantics are unchanged.

CORE owns new files under imulab-backend/test/core/sessions/application-recovery/.
Reuse reviewed primitives by import. The only existing helper change permitted is
an additive A-password-only export in platform-e1/terminal-input.mjs, preserving
existing exports/validation/timeouts/cleanup. Do not change accepted application,
provider or primary operator runtime logic, migrations, dependencies or shared
files. QA retains its existing tests/security/platform-e1/ and docs/release paths.

## Required operator protocol

The future specific user approval must explicitly cover this separate contingency.
Require the consumed primary run/source/approval identity and independent fresh
evidence: its child has stopped, runtime credentials are contained, hook is disabled,
and exactly reserved synthetic A has residual provider sessions with no unrelated
A use. A zero-session inventory requires no recovery login. An unavailable or
ambiguous inventory does not authorize guessing. Preserve original failure and
all application records; recovery cannot turn that failure into a passing proof.

Use the fixed staging project and A subject/email only. Obtain A's existing password
once through the hidden local input. No database-owner/admin/service-role secret,
new account, password reset, mail, B action or provider-schema mutation. Reuse the
existing pinned publishable key/configuration, strict TLS/native transport and
dependency versions. No credential in argv, env, files, logs or reports.

Allow at most one password login, one JWKS fetch, one current-user verification,
one explicit global logout and one post-logout current-user denial observation:
five HTTPS dispatches maximum, one attempt each, finite 30s work window and bounded
responses. Verify signature and standard issuer/audience/subject/session/expiry
claims plus online subject before global logout. With the hook disabled, the
custom original-anchor claim is not required for this cleanup-only credential;
do not weaken the actual application verifier. No application API call is allowed.

Use a distinct one-use approval schema/ledger tied to the primary run and exact
source/configuration/evidence pins. A consumed or expired recovery authorization,
or a mismatched, already-clean or uncontained primary, cannot release a command. Claim before private entry,
revalidate afterwards, retire on claim and never retry automatically. No active
approval/launcher should be created during local preparation.

An unknown recovery login/logout outcome stops immediately for independent
inventory and incident reconciliation. No recursion, second login/signout, JWT
forging, raw provider-table deletion or inferred dashboard control. Require final
zero A provider sessions and retained application-state/hook/runtime evidence.
Report provider session removal separately from cryptographic JWT expiry.

Independence means the operator command does not need the original child or its
lost token. It can run once authenticated network access is restored; it cannot
claim to work during a provider/network outage. Keep runtime contained and report
cleanup incomplete until the independent inventory establishes recovery. Existing
dashboard access and private password availability must be verified before release.

## Verification and handoff

Run only focused local checks for scope/subject rejection, exact dispatch sequence,
one-use refusal, no repeat after uncertain login/logout, safe secret/output handling
and the additive prompt. Accepted global logout, application, PostgreSQL and prior
input evidence are reused. No new database or broad test suite is required unless
a concrete changed behavior justifies it. Return a scoped committed package and
concise evidence. QA reviews actual changes and only distinct remaining risks.
TL then pins both accepted packages and presents the combined specific managed
approval. Main, production, paid resources and all downstream gates remain held.
