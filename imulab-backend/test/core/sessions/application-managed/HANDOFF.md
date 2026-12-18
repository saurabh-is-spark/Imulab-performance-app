# Bounded application-session package

12 October 2026. Local preparation under abd926e/44e04fa, integrated through
7d6403e. **Candidate for QA source review, not managed execution or release.**
No real credentials, managed requests, hook changes, active approval, launcher,
dependency installation, main/production change or new agent was used. The old
direct run5ab11197 remains consumed. Accepted runtime e9fc54c within ed1ef4b is
unchanged; the legacy router patch stays unapplied.

## 21 October parent connection diagnostic correction

Local candidate only, following the two consumed21 October attempts recorded at
integration0585cab. Their one-owner-attempt/zero-owner-SQL/null-proof results do
not establish wrong credentials, DNS/network failure, TLS failure or timeout.
The existing parent mapper discarded native `code` and shared `bindingCode`,
retaining only the generic `PROOF_FAILED`. A synthetic rejection through the
actual parent reproduces that information loss; no underlying managed connection
cause has been confirmed and no connection configuration fix is claimed.

The additive `ownerDiagnostics` report preserves the first safe fixed-enum error
category separately in `work` and `cleanup`. It reuses the accepted binding error
classifier, adding only fixed reachability/DNS classes `ENETUNREACH`,
`EHOSTUNREACH` and `EAI_AGAIN`. Stages are `POOL_SETUP`,
`ACQUIRE_OR_SOCKET_VERIFY` and `POOL_CLOSE`. Acquisition and socket validation share
one existing helper, so the combined stage deliberately does not claim that socket
validation ran. Later SQL failures are not mislabeled as connection failures.
Unknown or untyped/wrapped errors remain `OTHER` except for the exact pinned-driver
exception described below. No messages, stacks, nested causes, SQL, connection
strings, credentials or credential lengths are emitted; only the narrowly approved
outer message is used for the timeout exception. Teardown cannot overwrite the
original work category.
Existing primary/cleanup results, counters, deadlines, TLS/CA/host/role pins,
approval/input guards, privileges, runtime, schemas and dependencies are unchanged.

Focused regression commands, with core dumps disabled, from the repository root:

```sh
ulimit -S -c 0 && ulimit -H -c 0 && node --test \
  --test-name-pattern='parent preserves fixed connection categories' \
  imulab-backend/test/core/sessions/application-managed/owner-diagnostics.test.mjs
ulimit -S -c 0 && ulimit -H -c 0 && node --test \
  imulab-backend/test/core/sessions/application-managed/owner-diagnostics.test.mjs
```

Before the correction the first command failed1/1 because diagnostics were absent
(125.610792ms). Afterward the second passed3/3, no failures/skips/cancellations
(126.698208ms). The fixtures replace only the local pg Pool, exercise the actual
parent and socket verifier, check safe serialization and separate cleanup failure,
and record zero external-network attempts. No database, provider, child launch,
approval claim, ledger write, secret entry or managed request occurred. The older
evidence below is reused, not a newly rerun broad suite.
Both changed modules pass `node --check`; `git diff --check` passes. Scope checks
confirm no out-of-directory edits and unchanged runtime/dependency/shared-connection
sources against the historical execution commit.

Both managed approvals remain consumed, with recorded hook-disabled/unchanged
inventory evidence preserved; historical execution checkout52aac715 is untouched.
QA source review, TL integration and fresh pins/approval remain required before
any new managed attempt. **Separate release dependency:** recovery source and
primary-ancestry checks initially byte-pinned this directory to a51ef06. The later
802c2e5 alignment moved both literals to ac183373 without changing those guards.
The timeout follow-up below again requires an exact recovery re-pin after its
primary commit; no recovery guard is changed by the primary correction.

## 21 October pinned-driver timeout follow-up

QA2aaceeef180d36252833eb86227e7b6294d6d68c reproduced the pinned pg-pool3.14.0
timeout wrapper through actual pg8.23.0 and the parent. Its untyped outer Error was
classified `OTHER`. The classifier now preserves recognized top-level categories
first, then accepts only an `Error` with `code === undefined` and outer message
exactly `Connection terminated due to connection timeout`, returning the fixed enum
`DRIVER_CONNECTION_TIMEOUT`. This explicitly supersedes the original code-only
classification contract for that one literal. No substring/regex, elapsed-time or
cause traversal is used. The message/cause is never included in the result; typed
causes do not become a network, password or other root-cause diagnosis. Arbitrary
wrappers, `timeout expired`, near matches and unknown top-level codes remain `OTHER`.

The focused regression reuses QA's real Pool/Client/Connection with only an
in-memory stalled Duplex, verifies the two pinned driver source hashes and retains
all5000ms timers. The desired-enum test first failed1/1 (5148.616833ms) under
`--test-name-pattern='pinned driver timeout'`. After the correction the existing
owner-diagnostics.test.mjs command above passed4/4 (5112.93275ms), no failures,
skips or cancellations. Controls verify exact matching, Error type, typed-code
precedence, unknown-code rejection, ignored causes and safe serialization. One
simulated connect, zero writes, one destruction and one pool close were observed;
no network/socket/database/child, secret entry or managed operation occurred.
Syntax and whitespace checks pass. No deadlines, counters, outcome semantics,
connection guards, dependencies or historical evidence changed. The cause of both
consumed managed failures remains unknown. QA and the exact recovery re-pin remain
required before any release; this is only local candidate preparation.

## Implemented boundary

- `operator.mjs` supports a read-only source manifest and a separately approved
  operation. No active approval record or executable command is supplied here.
  `policy.mjs` requires clean reviewed ancestry, exact runtime/package/dependency/
  Node/configuration/CA/contract pins, a new UUID and fresh operator attestation.
  Scope is `ONE_BOUND_A_APPLICATION_SESSION`; its separate private ledger retires
  the run on claim, including cancelled input. It cannot reuse a direct approval.
- The additive hidden form collects owner and A passwords once. Only the parent
  receives owner credentials. Private FD3 carries runtime/A secrets; bounded FD4
  carries validated backend tuples. Child environment and core-dump checks reuse
  reviewed primitives. Raw provider, SQL, credential and child errors are not output.
- Before touching runtime LOGIN, the owner checks the existing exact hook verifier,
  SQL jsonb-text catalogue digest against `fixed.installedDigest`, migration
  ordinals/checksums, original binding/history/bootstrap audit, empty capabilities/
  assignments, zero A provider/application sessions and disabled restricted roles.
  UUID/text parameter casts are explicit. It changes only runtime credentials;
  operator remains NOLOGIN. Runtime validity is at most15 minutes.
- The managed worker uses the actual application factory and native provider,
  without an injected transport. A native HTTPS guard rejects unapproved host,
  TLS options, endpoint, method or exhausted budget before forwarding dispatch.
  Signed original anchor and token expiry are compared to real durable state and
  pre-renewal deadlines for three safe DTOs, including server reconstruction.
- Unknown activation is sampled before conditional cleanup. Only known active
  application state permits one application logout; known absence permits one
  provider-only logout. A possibly sent logout is never replayed. Lost token,
  failed verification or unavailable state remains reconciliation-required.
- The parent attempts fresh-owner runtime containment after any possible role
  mutation, including unknown COMMIT. It clears/expires the credential, checks
  disabled roles, terminates only exact recorded runtime tuples, checks locks and
  retained metadata, and requires fresh authentication refusal. Parent-owned
  socket storage is removed even after killing the child. SIGINT/TERM/HUP cancel
  work but leave the separate cleanup window available. Hard process/machine loss
  cannot guarantee automatic cleanup and is an explicit operator prerequisite.

## Dispatch accounting

The local equivalent normal schedule measured the following, not a managed run:

| Dispatch | Observed | Automatic cap |
| --- | ---: | ---: |
| Password login | 1 | 1 |
| JWKS | 3 | 4 |
| Current-user authority | 18 | 20 |
| Local provider logout | 1 | 1 |
| Total provider HTTPS | 23 | 26 |
| Private application HTTP | 5 | 6 |
| Child SQL query dispatches | 311 | 520 |
| Child physical connections | 1 fixture connection | 8 |

JWKS includes the additional standalone signature verifier plus two application
compositions. This replaces the proposal's unmeasured22/24 estimates. Three spare
HTTPS slots cover bounded accepted authority/conditional-cleanup behavior, not
outer retries, another login or another logout. A cap failure is a failed proof.
The fixture shares a restricted pool; production observation/TLS identity queries
and separate composition pools are not represented by its311/1 SQL/connection
counts. They are covered by enforced limits, not claimed measured equivalents.

Parent SQL is separately capped40 queries for provisioning and40 for cleanup;
600 total automatic query dispatches maximum. Multi-statement reviewed scripts
count as one driver query, not one SQL statement. Owner connect, cleanup connect
and fresh denial add at most3 physical attempts, hence at most11 with the child
(the approval's aggregate ceiling is12). Child connects are counted before the
physical dispatch, including failures. No pool fallback or explicit reconnect loop.

The parent has90s work and at most30s containment, with an absolute120s ceiling.
The child reserves15s within its remaining work window for provider cleanup.
Manual dashboard stages are outside these timers and outside the26-call Auth cap.
Their explicit action envelope is below; browser background traffic is not measured
or claimed to be machine-capped by this package. SQL/query counts are not network
packet counts. Missing child output means unknown observed counts, not zero calls.

## Held operator stages and cleanup

1. QA reviews this candidate; TL integrates and pins the clean final manifest.
   Before any hook enablement, obtain specific one-use managed approval covering
   manual settings, the automatic sequence, independent inventory and failure
   containment. Verify authenticated dashboard/SQL access and an independent
   operator connection usable if the local process/network fails. No management
   token is assumed, requested or read. Do not enter passwords during preparation.
2. After that approval, verify the exact project, unchanged signup/Data API/email
   safeguards, disabled hook and empty A sessions. Submit each read-only script
   once through the authenticated SQL editor: existing application-install/verify.sql,
   existing platform-e1/managed-hook-candidate/verify.sql, then this inventory.sql.
   This is3 declared manual SQL submissions, not automatic helper traffic.
3. Enable only the installed original-source hook in the existing authenticated
   dashboard and confirm its exact destination. Preserve a safe timestamped setting
   receipt and baseline/safeguard evidence digest. These become explicit operator
   attestations in a later approval record; the helper does not pretend it observed
   the dashboard. Claim once, then enter the two hidden fields. No secret belongs
   in chat, argv, environment, evidence, clipboard inspection or a file.
4. Run the one automatic sequence. On failure, stop proof, allow bounded containment
   and retain the safe result/ledger. Never rerun a consumed command. A successful
   automatic result is only `OBSERVED_PENDING_OPERATOR`, never managed acceptance.
5. Whether input was cancelled, the helper failed or proof completed, the operator
   must disable the hook using the authenticated dashboard and independently confirm
   it. This is the second declared manual setting change, not automatic restoration.
   If the parent could not contain runtime, the pre-approved operator must apply
   the same runtime-only NOLOGIN/password-null/expired containment and verify exact
   known backends; no broad termination or provider-schema mutation. Failed or
   unavailable containment remains an incident requiring explicit operator action.
6. Submit the same3 read-only scripts again after cleanup and confirm dashboard
   hook-disabled state. Thus the normal manual envelope is2 setting changes and
   6 SQL script submissions, plus prerequisite/confirmation views. Record actual
   actions/receipts; extra reconciliation is not silently authorized. Require zero
   A provider sessions, both roles disabled/expired, zero restricted backends/locks
   and guard locks, retained original data, one terminal application tombstone,
   activation/revocation/cleanup receipts and3 own-session operations/audits.
   Password clearing is established by acknowledged ALTER plus fresh denial, not
   a privileged verifier dump. Hook state needs a real dashboard receipt; SQL says
   `DASHBOARD_RECEIPT_REQUIRED`. Keep immutable history; never delete/reset it.

**Concrete release hold:** if login succeeds but its token is lost, or logout may
have executed without acknowledgement, this package cannot prove provider absence
or safely repeat signout. An authenticated, specifically approved provider-session
reconciliation/revocation path independent of this child has not been verified.
Do not invent a dashboard revoke control, management token, global logout, fresh
login, provider-table DELETE or password reset. TL must establish that path and its
scope/evidence before `cleanupReady` can truthfully be true. Runtime SQL containment
and hook disablement alone do not discharge provider cleanup. QA acceptance, final
integration pins and a fresh one-use approval also remain mandatory release holds.

## Focused local evidence

There are15 distinct tests with passing evidence across focused runs, not a new
full baseline pass. Reused7/7 initial checks (1942.291584ms) established one-use
scope, native dispatch refusal, safe input/receipts, cleanup decision matrix,
catalogue-drift refusal, real local HTTP/SQL schedule and actual PTY new/legacy
entry. New failure-path, parser, denial and physical-budget checks passed separately.
Actual private child exchange passes (253.76225ms): sanitized host, owner rejection,
secret-output rejection, cancellation/reaping and parent directory cleanup. Its
early fixture failure came from macOS adding __CF_USER_TEXT_ENCODING; the fixture
now uses the existing reviewed host check rather than inventing a stricter one.

Disk exhaustion interrupted two PostgreSQL tests before their assertions: first
migration returned STORAGE_UNAVAILABLE; isolation then failed during initdb with
`could not write to file base/5/...: No space left on device`. A commit also failed
creating index.lock; pending documentation writes failed without truncating saved
sources. No hidden managed retry or unrelated file cleanup followed. After TL
confirmed restored Git and2.4GiB free, only the2 blocked SQL checks and changed
preflight/cancellation checks ran: **4 passed,0 failed,2557.087375ms**. The amended
preflight negative cases then passed **1/1,85.974042ms**. No broader suite rerun.

Latest PostgreSQL command (repository root, existing tools only):

```sh
ulimit -S -c 0 && ulimit -H -c 0 && TMPDIR=/private/tmp \
CORE04_TOOL_ROOT=/private/tmp/imulab-boundary-tools-20261010 \
CORE04_POSTGRES_BIN=/private/tmp/imulab-boundary-tools-20261010/node_modules/@embedded-postgres/darwin-arm64/native/bin \
node --test --test-name-pattern='real SQL cleanup|bounded package schedule|accepted catalogue uses|operator interruption' \
imulab-backend/test/core/sessions/application-managed/package.test.mjs
```

The subsequent non-SQL command used the same test file with
`--test-name-pattern='accepted catalogue uses'` and core dumps disabled. It verifies
accepted migration ordinals, runtime-only mutation, and rejection of occupied
provider state or altered original bootstrap audit before credential changes.
The real cleanup case uses disposable local superuser/provider-schema stand-ins:
runtime is contained and exact backend terminated before retained-state rejection;
operator is unchanged, fresh role authentication is denied and inventory SQL runs.
This does not test the complete managed preflight/parent orchestration against a
provider installation or prove SCRAM password authentication over managed TLS.
Accepted direct/provider evidence is reused, not represented as new evidence.

Both resumed PostgreSQL tests removed their databases and private HTTP sockets;
external-network guard recorded zero attempts. JS syntax and diff whitespace checks
pass; src/ and package files equal ed1ef4b. No final managed inventory exists.

## Reviewed-file SHA-256 candidates

Paths below are relative to this directory except the shared input helper. These
are review pins, not an approval. A clean post-commit manifest additionally covers
this handoff and the complete actual helper/import/dependency closure. Its final
integration commit/hash must be generated by TL after review, never copied from a
working tree or substituted with the consumed direct package manifest.

| File | SHA-256 |
| --- | --- |
| database.mjs | 1afcdb2f8c8e2de45c17b59327114fd79d3560cac3dbcb27a270424dd4f67578 |
| dispatch.mjs | 0158eb6779bbaaaf32e3576639fc4d414e6df03dd5698aafaa64f3aba74803e2 |
| execute.mjs | 70e44eeb89e5e31293dd20a71ee08b25e83c566623a5bbb4726bfc63aa1e8713 |
| local-resources.mjs | 96c00939b9e5f8f33a7666d94c29bf7ef0dd2947f03507b2d55730383c626510 |
| operator.mjs | 4cefd19b7ffbc44b9773fd265f2f4f9fabf699567cbb3de7c8ca43ed67f32fd5 |
| policy.mjs | e8779432db24859dc0d32a1c38c0ce0497468b6cbd36d5b744f3da9814c07cd5 |
| schedule.mjs | 5113ee807a2334267e60e1e55cf61069620658f9bbecbcbbe18c5e3c0a5204ea |
| worker.mjs | e5a849b5c23f4ad0b028be7d474c1c8a648df3c7c95388febde2ddff42f39bd0 |
| inventory.sql | b95f2e94502caf514b0ef198b05459222e70fde1f968ebce32cdf7be49ce6ef0 |
| package.test.mjs | 0e88d6228f594c58815ccf190568d4bfbc782f31d2bd19457381836afea37da8 |
| owner-diagnostics.test.mjs | d70f1c7cd278e223a614c9bc2bc4010f0e3c42cb2dd64df04e59a464d52038cd |
| child-fixture.mjs | d1b5b8b372c58d2767da548b4cf1b7b4953c4bcbaeef3a7123f32c8eea4ad5f9 |
| terminal-fixture.py | 3f2eeff48e4bf5b12b200d176801c3f9913e7153f9e1810b2e992e063d9c846b |
| ../../platform-e1/terminal-input.mjs | 02421fd33493c4a845ae13846beaa49c9d705f995952641183125e2a72662b3a |
