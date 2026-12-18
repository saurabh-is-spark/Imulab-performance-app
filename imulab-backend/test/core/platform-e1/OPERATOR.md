# E1 private-descriptor operator — test-only handoff

Operator base: `daf59572aeebcfef12344c7c0ae0c28a3c1c4f39`. The `session-anchor`
test-tool extension starts from `d66942b2445b9a569158ea6421f6f0387f89e622`;
see `session-anchor-candidate/HANDOFF.md`. Existing modes and the QA protocol
are unchanged. No dependency, application runtime, migration, provider setting,
managed call, email or provisioning change is included.

## Entry points

The implemented managed-entry launcher is now documented in `LAUNCHER.md`.
Use its absolute-path, Node-digest-pinned shell command for actual local
execution; it cleans startup, disables core dumps, gathers hidden terminal
input and maintains the one-use approval ledger. The direct operator command
below remains its private-descriptor interface, not the normal launch path.

From the reviewed checkout, using the reviewed Node executable:

```sh
node --test imulab-backend/test/core/platform-e1/operator.test.mjs
node imulab-backend/test/core/platform-e1/operator.mjs --manifest
node imulab-backend/test/core/platform-e1/operator.mjs --input-fd 3 --approval-sha256 APPROVED_64_HEX_DIGEST
```

The final command is an **operator contract**, not a runnable credential example.
Descriptor 3 must already be an owned private pipe/Unix socket supplied by a
trusted local in-memory launcher. It must send one UTF-8 JSON envelope, then
close its writing end. No password, key, token, identity, secret-file path or
raw JSON is accepted on the command line. Do not substitute shell variables,
environment variables, here-documents, `echo`, repository files, browser tokens,
keychain scraping, or admin/service keys. Standard input and regular files are
rejected. The launcher owns channel privacy; a Unix socket's mode is not a
filesystem ACL. TCP sockets are rejected.

The launcher must scrub the environment, disable core dumps/debugging, use an
immutable reviewed checkout and trusted Node/Git binaries, and not inherit the
secret descriptor into any other child. The launcher starts only the fixed
operator after collecting credentials; the operator starts no subprocess after
reading its private descriptor. The operator rejects runtime flags and known Node/TLS/debug/
coverage overrides before reading the descriptor. This cannot undo malicious
preloads that have already executed: trusted process startup is a prerequisite,
not something an in-process check can attest. JavaScript strings cannot be
reliably zeroized; buffers are wiped and retained references dropped on exit.

The input has a 65,536-byte cap and a three-second EOF deadline. Each invocation
is serial, at most 32 HTTPS calls, three seconds per call through body read,
65,536 response bytes and 8,192 header bytes, with no retry. Only the exact
`https://rmypuzdijophgopiyixy.supabase.co` Auth origin is allowed. URL spelling,
method, query and credential-bearing headers are checked before opening HTTPS.
Redirects, proxy overrides, alternate origins, admin/signup/email routes and
compressed responses are rejected. TLS verifies certificates and hostname
against Node's bundled roots, minimum TLS 1.2, without connection pooling.

## Exact source and approval binding

`--manifest` reads no secret and performs no network call. It requires the
operator's executable modules, source-pinned probe, QA protocol and backend lockfile
to be committed at HEAD and byte-identical to that commit. HEAD must descend
from the accepted base. It also pins the reviewed probe and unchanged protocol and
records the Node version and actual executable SHA-256. Uncommitted, missing or
changed executable files produce `SOURCE_NOT_COMMITTED`, not an executable
managed release. Documentation/test-only modifications are not runtime inputs.

After independent review of the exact committed source and receipts, TL supplies
the approval digest **out of band** to the launcher. SHA-256 is over the exact
UTF-8 approval JSON string, including whitespace. The private input must not
choose both the approval record and its trusted digest. This is a TL/operator
attestation boundary, not a provider signature or independent proof that an
assertion is true. Never automatically approve a newly calculated input digest.

The private envelope has exactly three keys:

- `approval`: the exact approved JSON string described below.
- `receipts`: exactly `preflight`, `noEmail`, `inventoryBefore`, plus
  `sessionAnchorHook` only for `session-anchor`; each is an exact JSON string
  whose SHA-256 is pinned by the approval.
- `credentials`: exactly `publishableKey`, `identityA`, `identityB`. Only a
  modern `sb_publishable_…` key is accepted. Each identity has exactly `email`,
  `password`, `expectedSub`; the two emails/UUID subjects must be distinct.

The approval JSON object has exactly these fields:

| Field | Required value |
| --- | --- |
| `schemaVersion` | `core-e1-operator-approval-v1` |
| `runId` | Unique UUID assigned to this approved invocation |
| `projectRef` | `rmypuzdijophgopiyixy` |
| `mode` | `observe`, `logout-local`, `logout-global` or `session-anchor` |
| `issuedAtMs`, `expiresAtMs` | Integer epoch milliseconds; at most 15-minute approval, at least two minutes remaining |
| `source` | Exact `source` object from the reviewed `--manifest` output |
| `identities` | Exactly `A` and `B`; each SHA-256 of `JSON.stringify([email, expectedSub])`, no password |
| `receipts` | Exactly `preflight`, `noEmail`, `inventoryBefore`, plus `sessionAnchorHook` only for `session-anchor`; their exact string SHA-256 values |
| `cleanup` | `separate-operator-inventory-required` |

Each approval is for one invocation. `launch.sh`/`launcher.mjs` enforce single
use with the persistent, owner-private `~/.imulab-e1-approval-ledger` described
in `LAUNCHER.md`. The direct operator interface alone does not enforce replay
protection. A new run, scope, source, runtime, identity or receipt needs a new
reviewed approval. Do not reuse an approval after an ambiguous mutation.

## Actual receipts required before network

All receipts contain exactly their listed common and specific fields. Common
fields: `schemaVersion`, `projectRef` (the exact project), `observedAtMs` (integer
epoch milliseconds no later than approval issuance and no older than 15 minutes
at launch), and `evidenceSha256` (digest of the separately retained, reviewed
observation artifact). The operator does not download, create or independently
authenticate those external artifacts; TL must check their bytes and meaning.

| Receipt | Schema and additional fields |
| --- | --- |
| `preflight` | `core-e1-preflight-receipt-v1`; `signup: "disabled"`, `dataApi: "disabled"`, `emailHook: "enabled-constant-denial"` |
| `noEmail` | `core-e1-no-email-receipt-v1`; `operation: "synthetic-email-canary"`, `outcome: "denied-no-delivery"`, `deliveryCount: 0`, `preflightSha256` matching the exact preflight string |
| `inventoryBefore` | `core-e1-inventory-before-v1`; `identities` with exactly `A`, `B`, each containing exactly `identitySha256`, `classification: "dedicated-synthetic"`, `activeSessionCount: 0` |
| `sessionAnchorHook` (new mode only) | `core-e1-session-anchor-hook-receipt-v1`; `sourceCommit` matching the executable manifest, `hookBodySha256` and `verifySqlSha256` matching the pins below, `enabled: true`, `verification: "post-activation-exact-source-and-acl"` |

The canary observation cannot predate its preflight. Receipt strings, subjects,
emails, credentials and raw provider responses are never emitted. Output carries
only receipt/approval digests, safe source provenance, aliases and fixed results.
The existing hook-enabled receipt explicitly says canary `NOT_RUN`; it is **not**
an acceptable no-email receipt. The wrapper never makes an email/canary request.

The dedicated-account inventory applies to **all modes**, especially global
logout. Provisioning, inventory access and reconciliation belong to a separate
approved operator process; their privileges must never enter this probe.
The harness's legacy boolean preflight interface is populated only after these
bound receipt schemas pass; caller-provided preflight booleans are not accepted.

## Session-anchor observation only

The hook receipt must attest actual post-activation verification of the reviewed
body, owner/ACL/source and enabled setting in the exact project, with a retained
evidence artifact. The fixed hook body SHA-256 is
`52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046`;
the unchanged `managed-hook-candidate/verify.sql` SHA-256 is
`0456f3ffbcba80065a5078b88ab58fd97bc15e85d3567133c1b925e5cfb6c241`.
A preflight-only result or UI-enabled screenshot alone does not satisfy this
receipt. It adds no operator input, credential or automatic approval.

After A1/A2/B1 issuance, A1 refresh and online current checks, the probe waits
once for 45 seconds before ordinary cleanup. Managed execution uses a fixed
timer; only injected local fixtures may substitute the wait. There is no
callback, poll, extra request or selected logout experiment. The normal schedule
is 16 requests, or 17 with the existing one-time unknown-key JWKS refresh;
the 32-request bound and launcher's 120-second child deadline remain unchanged.

The signed `imulab_session_started_ms` must be a nonnegative safe integer, not
future-dated or beyond the issuance second. Subject and session UUIDs must bind
to the verified identity, and subject/session/original milliseconds must remain
exactly stable through refresh. The three issued sessions must be distinct;
their original milliseconds need not differ. Report samples use A1, A2, B1 and
A1-refreshed aliases, separate SHA-256 digests of each lowercase UUID's UTF-8
text (no salt or JSON wrapper), and original milliseconds. This digest format is
different from the existing approval's email/subject `identityDigest` format.

TL independently runs its approved bounded read-only inventory query during
this window, then compares each sample by subject/session digest and original
milliseconds. The final report records `openedAtMs`, `scheduledCloseAtMs` and
`closedAtMs`; the inventory observation must fall within the completed window.
No inventory evidence is collected or declared authoritative by this tool:
`sourceAuthoritative` stays false and `inventoryComparison` stays
`SEPARATE_TL_READ_ONLY_COMPARISON_REQUIRED`. Signature validity alone is not
an authoritative original-session source. A separate post-cleanup inventory
is still required.

Cooperative operator SIGINT/SIGTERM/SIGHUP aborts observation and attempts known
session cleanup. A launcher cancellation/hard deadline, SIGKILL or lost process
may prevent that cleanup: preserve the consumed approval and reconcile through
the separate operator, never rerun unchanged.

## Results, cleanup and remaining blockers

Exit 0 means only `OBSERVED_NOT_ACCEPTED`. Exit 2 means blocked/uncertain; do not
retry blindly. Known missing/mismatched inputs fail before network with a fixed
reason code. An unexpected failure after probe dispatch records unknown call
counts and operator reconciliation, never a fabricated zero-call/clean result.
Process termination can lose its report; the operator must reconcile then too.

Keep the exact stdout report bytes. In a **separate post-run operator receipt**,
bind its SHA-256, `runId`, exact project, observation time, identity alias
inventory/evidence digests, and actual residual session/resource counts. Include
untracked/uncertain mutations; a token denial is not an inventory. Do not attach
admin credentials or raw rows. Do not rewrite the original probe report.

The wrapper always leaves `cleanupInventory` as
`SEPARATE_OPERATOR_RECEIPT_REQUIRED`, count `null`. The accepted harness's
`ACKNOWLEDGED_NOT_INVENTORIED` is only API cleanup acknowledgment, not zero
residual resources. Cleanup failure requires separate reconciliation authority;
the wrapper neither grants that authority nor invents its receipt.

Coverage is limited to login/online controls, refresh/device observations, the
explicitly selected logout scope, or the separately gated session-anchor mode.
Session-anchor reports E1-05 `NOT_RUN`, reusing existing logout evidence. No
SQL/application adapter ran. An authoritative immutable original-session-start
source still requires separate comparison; transaction-current provider
authority remains blocked. No CORE-05 acceptance, full nine-group QA coverage,
MFA, aged-session proof, deployment or production readiness follows.

Smallest missing managed-execution input: independently reviewed source approval
plus **actual fresh no-email canary/preflight and dedicated pre-inventory
receipts**, plus actual post-activation hook verification for `session-anchor`,
bound to the two synthetic credentials/public key delivered through the private
descriptor. TL then owns the bounded execution and separate actual
post-run inventory receipt. No real credentials or receipt claims were obtained
or manufactured while implementing/testing this entry point.
