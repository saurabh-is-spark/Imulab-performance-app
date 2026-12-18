# Reserved-A provider recovery: local candidate

12 October 2026. Preparation under b74f1aa and clarification649ac34. **For QA review,
not managed execution.** No active approval, released launcher, password entry,
managed request, new database, dependency/resource, main/production edit or agent.
Primary application/managed-package bytes remain identical to accepted a51ef06;
only the expressly allowed additive A-only terminal export changes a shared helper.

## 21 October timeout correction baseline alignment

The exact two policy baselines and synthetic fixture now name primary correction
7d168f55b2345e983e30c31cddcf6ac68c9c9d98, replacing ac183373 with no alternate
baseline. This follows QA2aaceeef's pinned-driver finding and the approved narrow
`DRIVER_CONNECTION_TIMEOUT` exception; it does not alter recovery behavior or
acceptance guards. Prior sections below retain their historical evidence.

Exact replacement assertions establish only two policy literals and one fixture
literal changed. The current primary matches the new baseline; ac183373 fails the
unchanged guarded-path comparison. Runtime/src and package/dependency-manifest
bytes still equal a51ef06. The same consumed-primary command below passed1/1,
248.329583ms (leaf148.656875ms), no skips/cancellations, with synthetic ledgers
removed. Syntax, whitespace and scope checks pass; no broad suite, managed call,
database, real ledger or private input was used. The primary's focused4/4 and
red-to-green real-driver evidence are in its handoff; they were not rerun here.

Both exact commits still require QA acceptance and final clean integrated
manifests. The two historical managed failures remain consumed and their causes
unknown; no approval, recovery eligibility or managed release is inferred.

## 21 October primary diagnostic baseline alignment

Candidate preparation only, conditional on independent QA accepting both primary
ac18337324032e75833b5cb6ec643b8da65d6cfb and this exact pin correction. The two
literal primary baselines in `policy.mjs` now name that candidate; the synthetic
test fixture uses the same commit. Byte-equality and consumed-run/retirement/outcome
guards are otherwise byte-for-byte unchanged. There is no dynamic HEAD baseline,
alternate accepted baseline or allow-any path. The historical statements below
describe their original candidates, not the newly aligned primary.

`git diff --exit-code a51ef06a5c7d9c5eaf1ff730012adea6524b26ef ac18337324032e75833b5cb6ec643b8da65d6cfb -- imulab-backend/src imulab-backend/package.json imulab-backend/package-lock.json`
passes: accepted runtime and dependency manifest/lock bytes are identical. A local
source check confirms the current primary equals the exact new baseline and the
old primary differs under the unchanged guarded paths; it is not silently accepted.
Exact replacement assertions confirm only two policy literals and one fixture
literal changed. No primary, shared-helper, dependency or historical execution
checkout source was edited in this correction.

Only the primary-binding regression ran:
`ulimit -S -c 0 && ulimit -H -c 0 && node --test --test-name-pattern='consumed failed primary' imulab-backend/test/core/sessions/application-recovery/package.test.mjs`.
Result:1 passed/0 failed,256.7995ms (leaf156.784334ms), no skips/cancellations.
It covers matching consumed FAILED_RECONCILE and LOST_RECEIPT primary fixtures,
chronology/source/outcome mismatches and repeated or second recovery refusal.
Temporary synthetic ledgers were removed. Both changed modules pass `node --check`
and `git diff --check` passes. No broad recovery/provider suite, managed request,
database operation or private-input request occurred; real ledgers are untouched.

QA acceptance, TL integration, fresh primary/recovery manifests and any separately
authorised managed execution remain outstanding. This update clears only the local
pin incompatibility; it does not establish the cause of the consumed21 October
connection failures, approve recovery for their empty inventories or release a run.

## 13 October verifier correction

Narrow correction to04dd6b5 following QA a6cdd050: the recovery JWK validator now
uses the accepted application's optional-boolean `ext` check. Absent/true/false
remain valid; other JSON types stop at SIGNATURE before online identity or global
signout. No accepted application/primary runtime, earlier helper or QA file changes.
QA's original failed regression/pin remain preserved; independent rerun is pending.

Only the new owner regression ran:
`ulimit -S -c 0 && ulimit -H -c 0 && node --test --test-name-pattern='recovery JWK ext' imulab-backend/test/core/sessions/application-recovery/package.test.mjs`.
Result:1 passed/0 failed,118.326834ms (leaf12.910709ms). Three valid controls each
completed5 intercepted dispatches. Seven malformed values (strings "true"/"false",
null,0,1,object,array) each stopped after login/JWKS:2 dispatches, no signature/online
verification success and no signout. Actual recovery orchestration and synthetic
ES256 signatures were used; HTTPS interception was restored, external attempts0.
No private input, ledger, PostgreSQL, application socket, managed request or broad
suite rerun. The two changed file pins below supersede only their prior values.

## Independent cleanup protocol

This is a separate contingency, not an application replay or automatic fallback.
It does not require the failed child's process or lost access token. It requires
restored authenticated network access, A's existing private password, pinned source
and the preserved primary ledger. It does not claim recovery during an outage.
If those prerequisites or independent inventory are unavailable, do not run it.

After separate specific user approval and operator readiness:

1. Preserve the failed primary report/consumed claim/source identity. Stop its
   child, contain runtime credentials and independently observe the hook disabled.
   Inventory exactly reserved A; confirm no unrelated A use and retain the original
   application state. Zero residual sessions means no recovery login; unknown or
   uncontained state is not authorization. Global signout affects every A session.
2. Produce a safe independent evidence record and pin its exact byte hash in the
   new recovery approval. Evidence is an operator attestation, not a dashboard
   observation made by this program. It binds primary identity/failure, project,
   fixed A subject, positive residual-session count, stopped child, contained
   runtime, disabled hook, exclusive A use, application-state/inventory/settings
   receipt hashes and observer/time. It must be no older than5 minutes and later
   than the consumed primary claim and any recorded failure outcome.
3. The command validates source/configuration pins, that evidence and the primary
   private ledger before claiming a distinct recovery authorization. It claims
   before private input and validates everything again afterwards. Enter only A's
   existing password in the hidden prompt. No owner/admin/service-role secret,
   new credential, clipboard inspection, email or B action is needed.
4. Perform exactly the following sequence, once each, under a30s monotonic work
   limit and the remaining approval/evidence freshness deadline:

   | Step | Native HTTPS request |
   | --- | --- |
   | Login | POST /auth/v1/token?grant_type=password |
   | Signature keys | GET /auth/v1/.well-known/jwks.json |
   | Online subject | GET /auth/v1/user |
   | Explicit global signout | POST /auth/v1/logout?scope=global |
   | Former-token denial | GET /auth/v1/user |

   Guard accounting happens before native forwarding, including failed/unknown
   dispatches. Maximum5 calls; no refresh, local logout, retry, second JWKS fetch,
   redirect, alternate host, application API, SQL, dashboard or management API.
   Each request is bounded at4s, response64KiB and headers16KiB. HTTPS requires
   hostname verification, trusted roots, TLS>=1.2 and no shared connection agent.
5. On any uncertain login/logout, bad signature/subject, transport/response error,
   cancellation or expiry, stop immediately. No additional login/signout or
   recursive recovery follows. Keep runtime contained and hook disabled; conduct
   independent inventory/incident reconciliation. A consumed contingency cannot
   be released again by simply minting another run ID for that primary.
6. After any attempt, independently inventory A sessions and unchanged application
   state, hook-disabled setting and runtime containment. Reuse the primary package's
   read-only inventory.sql and existing dashboard receipts, under explicit manual
   approval; no new database command is embedded here. Pin the stable application
   portion separately from inventory time/provider-session count so retained-state
   comparison does not confuse intended provider cleanup with application mutation.
   Final zero A sessions is mandatory before cleanup acceptance. Preserve all
   application tombstones, operations, audits, binding/history and original failure.

The successful automatic report is only `SIGNOUT_OBSERVED_PENDING_INVENTORY`.
It records signature/online-subject verification, global204 and online denial, not
provider absence or an application pass. Access-token cryptographic expiry remains
unchanged; session removal does not imply immediate invalidity of every signed JWT.
Manual inventory/dashboard traffic is separately authorized and reported, outside
the5 automatic Auth requests/30s window. No final managed evidence exists here.

## Authorization and custody

`core-application-recovery-approval-v1`, scope `RESERVED_A_PROVIDER_RECOVERY_ONLY`,
binds new run/window, exact manifest/caps, primary run/source/approval/failure and
evidence hash. Source equality includes the actual new/imported code, Node, pg/jose
dependency trees, fixed public configuration/CA and existing contract. Primary
source must resolve locally and retain accepted application/package bytes.

The expected primary is **already consumed**. Both its run/approval claims and
retirement record must match. For FAILED_RECONCILE, the recorded outcome must have
exit2 and the exact result hash. LOST_RECEIPT requires no outcome file plus the
fresh independent failure/state attestation. Successful, missing, mismatched or
ambiguous primary records are rejected. If its ledger was lost, do not infer it.

Recovery uses a different private ledger, `.imulab-application-recovery-ledger`:
durable run/approval claims plus fsynced exclusive primary-linked retirement.
Repeated recovery authorization or another recovery ID for that primary is refused;
the consumed primary itself is not mistakenly rejected. Interrupted input burns
the contingency. No credentials enter ledger/report/files/argv/environment.
Secret custody uses the reviewed hidden input, sanitized host/core-dump check and
existing native login. JavaScript string erasure cannot be guaranteed.

Standard verification reuses run8's `verifyProbeJwt` with additional strict header,
JWKS and UUID checks. It checks signed issuer/audience/subject/session/expiry,
authenticated role, AAL and non-anonymous identity; the reviewed900s token lifetime
remains required. Only this cleanup credential omits the application-only original
anchor requirement. The actual application verifier is unchanged and still rejects
the same anchorless synthetic token. Native current-user validation also reuses the
accepted adapter. Only JWKS/global204 need the new bounded native request segment;
the old two-account transport is not misused with fabricated B credentials.

Accepted global-signout behavior is reused from run8, QA a776790 and
docs/technical-lead/sprint/E1_RUN8_RESULT.md (original report SHA-256
4dcd8159b460c0d6d9c3237e121db355faa03a658db8088d8675048615fc153b).
That provider schedule was not rerun. No historical managed evidence is changed.

## Local validation and handoff

`ulimit -S -c 0 && ulimit -H -c 0 && node --test imulab-backend/test/core/sessions/application-recovery/package.test.mjs`
passed7/7,297.335083ms. Tests cover evidence/scope/freshness refusal, consumed-primary
versus consumed-recovery behavior, cleanup-only signature/subject checks, exact
native5-call sequence, no replay after uncertainty, budget refusal and the actual
A-only PTY prompt plus preserved application form. Native calls are intercepted;
synthetic ES256 signatures and actual verification run locally, not against TLS.
No managed action or full provider/application suite is claimed.

After tightening primary chronology/source checks, fsync and JWK key-ops validation,
only `--test-name-pattern='consumed failed primary|cleanup-only standard signature|native cleanup sequence'`
ran:3/3,303.051042ms. Added native TLS-option/sixth-dispatch assertions then ran only
`--test-name-pattern='native cleanup sequence|native dispatch guard'`:2/2,89.114416ms.
These are accumulated focused passes. Temporary synthetic ledgers were removed,
PTY subprocesses reaped, HTTPS interception restored and external attempts remained0.
No PostgreSQL or application socket was created. Syntax/diff checks pass; frozen
application, package/dependency files and primary managed package are unchanged.

Remaining release steps: independent QA review of these actual bytes, TL integration,
fresh manifests for **both** primary and recovery (the additive input helper changes
their import-tree hash), combined specific user approval and genuinely observed
operator readiness/evidence. This candidate supplies the missing concrete bounded
contingency; it does not itself establish future cleanup or release any downstream
CORE-05, profile or phone gate. No execution-ready approval template is supplied.

Review SHA-256 pins, relative to this directory:

| File | SHA-256 |
| --- | --- |
| operator.mjs | 95dae0d961169dc1a2956c3e9da382da56611bef3d10e310f67d9e57e1138b02 |
| policy.mjs | 851dff95e963d4995039cd0442997db28854784be2f1cc9dafa073a98d2c0d59 |
| recovery.mjs | 115a82eba7dad9097d4946ece89fcadae301b82bca81c4417b1e8f0690b152b0 |
| package.test.mjs | f63b55f03d675f2d2b94e25b6be17037fb50178f344e567061d6c97b1015b652 |
| ../../platform-e1/terminal-input.mjs | d31bee89ab0c55d53c0784e188c3f346bddb0878723d2781f4d7fa970ad7601b |
