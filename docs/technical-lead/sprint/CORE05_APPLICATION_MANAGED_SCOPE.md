# Bounded managed application-session package

12 October 2026. TL local preparation grant following the user's instruction to
continue. Baseline ed1ef4b includes the accepted local HTTP application, CORE
e9fc54c and QA 78e2f02. This grant authorizes local package implementation and
focused independent review only. It authorizes no managed request or secret entry.
The prior direct run 5ab11197-73b8-4dff-8ea2-5f3954b9a302 remains consumed.

## Deliverable and ownership

CORE implements the smallest executable operator package for the sequence in
test/core/sessions/APPLICATION-MANAGED-PROPOSAL.md: one existing bound synthetic A,
one provider login, application activation/read/reconstruction/read/logout/denial
using the accepted real application factory on a private Unix socket and existing
direct staging database. No public listener, phone launch, profile, new identity,
bootstrap, migration, dependency installation or broader ticket implementation.

CORE may add package, tests and handoff files under
imulab-backend/test/core/sessions/application-managed/ and update the managed
proposal. Reuse reviewed application-install and platform-e1 primitives by import;
do not copy or mutate the consumed direct execution package. Accepted src/ runtime
bytes, shared files, old evidence and earlier helpers remain unchanged. If a small
additional change is genuinely required, return its exact justification to TL
before editing outside this grant. QA owns tests/security/platform-e1/ and
docs/release/PLATFORM_E1*.md. TL retains integration and release authority.

One explicit helper exception: platform-e1/terminal-input.mjs may gain an additive
two-field application entry export for owner password and A password, preserving
the existing exports, prompts, validation, timeout and cleanup behavior. Its current
reader destroys stdin on completion, so calling the one-field reader twice cannot
work. Reuse its private input machinery rather than creating a second implementation;
test only the new form and compatibility of the unchanged public entry points.

## Resolve these release gaps in code and evidence

1. Pin the accepted integrated source, actual helper/import closure, dependencies,
   configuration, CA, original-source hook and exact DTO. Create a distinct one-use
   approval/ledger scope and retirement path; no old run, approval or launcher reuse.
2. Account for every external request, including login, signature verification,
   application authority, cleanup and any independent inventory. The proposal's
   22/24 numbers are estimates, not requirements to force unsupported behavior.
   Measure the local equivalent schedule and enforce a justified finite dispatch
   bound without substituting a synthetic provider into managed composition.
   Identify dashboard control actions separately. No automatic retry or fallback.
3. Produce positive original-anchor and pre-renewal-expiry evidence from the
   existing signed claims and durable state. Reuse accepted provider provenance;
   do not repeat old refresh/global-logout/email schedules or weaken semantics.
4. Make cleanup conditional on known state. Reconcile uncertain activation/logout
   without replaying a possibly executed signout. Retain session tombstone, audits,
   operation history and all original binding/history; no destructive reset.
5. Specify the real hook enable/disable mechanism without assuming a management
   token. Dashboard-controlled steps must be outside the automated 90s work/30s
   cleanup window, with explicit prerequisites, stop behavior and cleanup evidence.
   Never claim a manual setting reverted automatically. Release requires a credible
   operator cleanup path even if the child or local network fails.
6. Keep owner password only in the provisioning parent. Reuse reviewed hidden input
   for owner and A passwords, existing public key/CA, bounded private descriptors,
   sanitized environment, core-dump denial and safe receipts. No secrets in files,
   logs, chat, argv, environment or clipboard reads. No password request now.
7. Runtime-only temporary credential, LOGIN <=15min, unchanged grants; operator
   remains NOLOGIN. Always attempt exact cleanup, verify runtime NOLOGIN/password
   cleared/expired and one fresh former-credential denial, exact run backends/locks,
   stopped HTTP/pools and removed socket. Record independent read-only inventory
   requirements, including hook disabled and provider sessions absent.

## Efficient local acceptance

Use existing tools and local disposable PostgreSQL only. Test the new schedule,
budget refusal, one-use authorization, safe receipt/secret boundary and distinct
cleanup uncertainty paths. Reuse passing application/provider/store evidence.
No full baseline or repeated provider test suite merely for reassurance. Record
commands, results, actual hashes and cleanup; local doubles remain local evidence.
Return one scoped candidate with concise handoff and any concrete unresolved gap.

QA reviews the actual package and runs only an independent check addressing a
changed boundary or remaining distinct risk. TL reviews and integrates accepted
bytes, prepares the exact operator record, then requests a specific one-use managed
approval. No launcher is released, claim created, hook enabled, role changed,
password collected or staging call made under this preparation grant. Main,
production, paid resources and downstream gates remain unchanged.
