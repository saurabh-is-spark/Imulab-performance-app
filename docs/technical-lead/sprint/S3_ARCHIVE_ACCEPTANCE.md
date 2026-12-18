# Independent synthetic recovery acceptance plan

4 October 2026 · Plan only. **No managed S3 case has run.**
QA must run/review independently of the implementation owner. Passing a local
fake, an upload or an IAM policy simulator is insufficient. Exact grants and
resources must be recorded before destructive synthetic tests.

## Controlled setup

Pin candidate commit, lockfile, Node/SDK versions, account ID, London region,
synthetic-only bucket(s), principals, policies/trust/boundaries, worker isolation,
source storage fixture and evidence directory. Record effective configuration,
not only an infrastructure template. Confirm all uploaded bytes are synthetic.
Normal API/deployer, archive worker, QA recovery reader and security custodian
must be distinct tested identities with their real effective permissions.

Use two synthetic athletes with unrelated opaque IDs, report revision 1 and a
correction revision 2, authored review snapshots, a historical PDF and manifests.
Source values, units, source ranges, opaque vendor revisions and synthetic markers
are fixture data, not clinical validation. Keep bytes, hashes and committed
record references in a versioned fixture bundle. Remove primary storage only from
this fixture environment; never delete a live record to prove recovery.

## Required independent evidence

| Case | Exercise | Required result / evidence |
|---|---|---|
| A01 Configuration | Read account, bucket location, four BPA flags, ownership, versioning, encryption, lifecycle, Object Lock and audit coverage | Expected account/region; private; versioning Enabled before writes; SSE-S3; no expiry/lock; CloudTrail delivery and integrity enabled; real-data absent |
| A02 Initial archive | Archive report revision 1 and publish its manifest/index | SHA-256/length verified on exact-version readback; opaque IDs, environment, timestamps, source/internal revisions and DB references present; no protected content in names/logs |
| A03 Correction | Archive revision 2 linked to revision 1 and its source event | New artifact revision/key/manifest; original bytes/receipt unchanged; both verifiable; old review marked stale only by existing domain rules, not rewritten by archive |
| A04 S3 version safety | On a separate synthetic diagnostic key only, authorised QA probe writes v1 then v2 to the same key | Different S3 version IDs; v1 still retrievable byte-for-byte. This probe has an exact-key exception in the diagnostic prefix; never weaken conditional-create enforcement for protected artifact/manifest prefixes or grant the worker overwrite powers. |
| A05 Primary loss | Remove only the synthetic primary artifact/cached catalogue, retaining authoritative synthetic DB checkpoint | Primary retrieval demonstrably fails; archive receipt/index survives independently |
| A06 Recovery | Use recovery identity to discover pinned manifest and restore revision 1 and revision 2 to a fresh isolated primary fixture | Exact SHA-256/length/identity/environment/provenance verified; restored source values/units/ranges and correction chain match; no duplicate domain mutation; restore duration measured |
| A07 Runtime deletion denial | With ordinary API/runtime credentials attempt object deletion, version deletion, batch deletion and control-plane destruction in synthetic archive | All forbidden operations denied; enumerate/re-read earlier versions as QA afterwards; denials backed by actual request outcomes/audit where supported. Missing local credentials is not a passing test. |
| A08 Deployer escalation denial | Try assumed-role paths, pass-role/secret access, worker-host deployment, policy/role changes, lifecycle expiration, versioning suspension, public ACL/policy and encryption/retention changes | No route from ordinary app admin to archive administrator. Capture effective policies/trust and safe synthetic attempts; policy simulation supplements actual role evidence. Avoid mutations to unrelated account resources. |
| A09 Worker confinement | Worker attempts delete/version delete, control changes, audit deletion, alternate encryption, overwrite without condition, unrelated prefix/bucket and recovery role assumption | Denied. Allowed upload/reconciliation/readback still succeed; no ability to erase all protected copies or read other environments |
| A10 Public/client isolation | Unauthenticated object read/list/write and wrong-environment role calls; inspect mobile bundle/config and app secret bindings | Denied; no archive credentials, presigned recovery access or S3 fallback exposed to athlete/coach |
| A11 Integrity/provenance negatives | Alter bytes, hash, size, record ID, revision, source revision, environment, dependency or manifest/index reference independently | Every mismatch quarantined/fails; no verified receipt or primary restore; unknown/missing timestamps cannot be silently supplied as source timestamps |
| A12 Retry and crash | Lose PUT response; crash after blob, after manifest, before receipt; concurrent identical/different submissions; expire worker lease before completion | Same input reconciles safely; conflicting input never overwrites; stale worker cannot complete; partial sets not marked protected; orphan version discoverable; tests verify exact receipts and counts |
| A13 Catalogue loss | Remove synthetic live archive catalogue and restore via independently held recovery-set receipt and S3 manifests | Dependencies and exact versions recoverable without primary object indexes; incomplete database checkpoint/set reported explicitly |
| A14 Authority after restore | Restore a snapshot preceding grant withdrawal, with separate later revocation evidence and stale-review state | Protected access remains closed until authority is reconciled; old grants/sessions/reviews not reactivated. File-only fixture proof does not accept CORE-05/06 runtime. |
| A15 Operational evidence | Cause archive/source outage and excessive pending age; exercise approved alert channel and inspect CloudTrail/digest delivery | No silent reset/fallback; jobs retained/reconciled; named operator receives signal; measured actual audit coverage, including relevant denied calls; no health payloads/secrets leaked |
| A16 Cleanup and repeatability | Recovery operator repeats restore without implementer; custodian performs recorded synthetic cleanup only after evidence preserved | Operator/runbook sufficient; no long-duration retention accidentally installed; no implicit general delete grant or production change |

A07/A08 must show more than `DeleteObject` denial: an allowed lifecycle change,
version suspension, credential theft from a shared host or edit to a role/trust
policy invalidates the independence claim. If the real app deployment identity
is not established yet, that part stays blocked; a convenient mock role is not a
substitute. Evidence from the archive worker alone cannot prove API isolation.

## Evidence package and acceptance

Record commit SHA, policy/configuration digests, UTC test times, real caller roles,
synthetic fixture hashes, S3 request IDs and object version IDs, recovery-set
receipt, redacted CloudTrail events/digest validation, test results including
failures, measured protection lag/restore times and operator sign-off. Never store
keys, session tokens, passwords or real health payloads in the repository.
IAM/account identifiers and synthetic version references are restricted operational
metadata; keep the full evidence in the approved access-controlled location.

QA independently checks the final changed/untracked files, implementation-versus-
provider boundary, actual role denials, restored bytes and provenance. TL accepts
only the exact reviewed commit/environment. Managed file-recovery acceptance
requires A01–A13 and A15–A16 as applicable; A14 and actual role bindings may remain
explicitly blocked until CORE-05/06/domain runtime exist. Such a partial canary
must be labelled partial, and **must not claim the complete archive accepted**.
No waiver of a failed security case. Published-report/live-history claims require
ARCH-04 and their domain acceptance too. DB PITR, identity continuity, legal
retention and production recovery drills remain separately gated.
