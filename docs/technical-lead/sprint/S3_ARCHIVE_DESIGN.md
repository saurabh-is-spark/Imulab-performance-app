# Independent recovery archive — implementation design

4 October 2026 · Design v1 · TL scope decision: **CONFIRMED, additive recovery only**.
Implementation and managed recovery acceptance: **NOT COMPLETE**.

## Decision and boundary

Implement an IMULAB archive interface with an S3 adapter, operated by a separate
Node process and separate security principal. It copies selected committed
artifacts for recovery; it never answers athlete requests, grants access, decides
clinical status, or becomes a fallback live store. Supabase/PostgreSQL remains
the proposed live platform, pending the existing platform acceptance gates.
This decision neither selects AWS for the application nor resolves CORE-05.

```mermaid
flowchart LR
  Phone[Expo] --> API[Authoritative Node API]
  API --> DB[(PostgreSQL)]
  API --> Primary[Private primary object storage]
  DB -->|committed revision and archive intent| Worker[Separate Node archive process]
  Primary -->|bounded read of pinned artifact| Worker
  Worker -->|append artifact and manifest| Archive[Private S3 recovery archive]
  Archive -->|explicit version, operator only| Restore[Isolated recovery workspace]
  Restore -->|verified and separately authorised restore| Primary
```

**TL confirmation:** the design preserves frozen TL-02 1.0.0 at
`8b85aeac9c4516fd1c5d944c69f2667056fc67fb`, existing subject/grant/revocation
semantics, internal identities, source-vs-internal revisions, authored publication,
and repository transactions. No domain DTO or publication acceptance condition
is changed. Archive health is an operational status, not a clinical/review status.
No runtime file, dependency, cloud resource or identity setting is changed by
this design. Bounded work and gates are in [S3_ARCHIVE_TICKETS.md](S3_ARCHIVE_TICKETS.md).

## Fit with the actual repository

Reviewed integration `c072131` and the authoritative SPRINT_PLAN.md, BACKLOG.md,
OWNERSHIP.md, CONTRACTS.md, TL-02_PLATFORM_BINDING.md and current STATUS.md.

- Accepted CORE-04 `src/persistence/repository.mjs` provides transactional
  `enqueue`, fenced `claim`, `admit` and `complete`. Its migration includes an
  outbox `reconciliation_required` state. There is no archive dispatcher or
  reconciliation completion API today. Reuse the transaction semantics; do not
  claim that adding an intent already delivers a reliable worker.
- The current lab webhook still calls the prototype lab store. Its JSON path is
  not the proposed protected archive source. LAB-04/05 and policy cutover remain
  prerequisite to attaching real ingestion. No accepted managed primary-object
  storage/reviewer-PDF recovery implementation was found in the inspected source.
- LAB-07/08 own authored publication and report presentation; COACH-05 owns
  persisted plan versions. Those tickets retain their prerequisite gates.
- CORE-04's existing restore proof covers a disposable local PostgreSQL cluster,
  not managed backup/PITR or files. This archive must obtain its own proof.
- No S3, Cognito, RDS, ECS/Fargate, API Gateway, new queue service, public endpoint
  or primary-storage rewrite is required to design this subsystem. A worker host
  is still to be selected; it must not be presumed to exist or be free.

## Minimum protected artifacts

| Include when produced by an accepted route | Recovery purpose / owner |
|---|---|
| Original accepted final blood-report file, plus each corrected report | Preserve exact lab evidence and supersession chain; LAB |
| Published reviewer report artifact, each authored version | Preserve author, publication time, pinned result revisions and exact published content; LAB |
| Generated PDF that was issued or is necessary to reconstruct a historical report | Retain exact bytes, template/renderer version and evidence pins; LAB. Regeneration alone is insufficient when output may change. |
| Immutable published plan/export artifact, if one is issued | Preserve the issued representation and pinned evidence; COACH. Structured plans stay in PostgreSQL. |
| Recovery manifests, archive receipts and recovery-set indexes | Find exact artifact versions and their authoritative database revisions even after loss of the primary object catalogue; CORE/TL |

Restricted accepted source payloads needed to explain a result belong in the
protected record/export design, with minimum necessary fields and the approved
retention class. Do not sweep all raw webhook traffic into this archive.
Quarantined/unassociated inputs are a separate LAB lifecycle decision; they are
not silently promoted to final evidence. A clinically relevant partial result
requires explicit classification if used before final publication.

Exclude caches, temp uploads, previews, replaceable UI assets, ordinary application
logs, routine wearable samples and drafts. Preserve a wearable evidence snapshot
only if a published report/plan actually pins it and exact historical reconstruction
requires it. Never invent Garmin access or clinical/product approval.

## Archive contract and integrity

Supplementary internal operational schema `imulab.archive/1`; not a revision of
the frozen public contracts. Separate publisher and recovery interfaces:

- `appendArtifact(descriptor, byteStream, operationId) -> receipt`
- `reconcileArtifact(expectedDescriptor, operationId) -> absent | verifiedReceipt | conflict`
- `restoreArtifact(receipt, isolatedDestination) -> verifiedRestoration`
- `inspectRecoverySet(setId) -> verified manifest and completeness result`

The normal API gets neither `restoreArtifact` nor a delete method. Retention
execution is a separately authorised operator tool, not an application method.
The adapter alone maps opaque archive references to S3 bucket/key/version IDs.
No AWS SDK types escape into domain code. A new adapter must implement the same
byte-integrity, revision, retry and recovery invariants.

Every logical archive record comprises an input descriptor and a verified output
receipt. `archivedAt`, `archiveRef` and `archiveVersionRef` are receipt fields
assigned after upload, never guessed in advance. Together they record:

| Field | Required meaning |
|---|---|
| `schemaVersion`, `artifactId`, `artifactRevision` | Schema identifier, immutable opaque IMULAB artifact ID and positive internal revision; never reuse a revision for different bytes |
| `environment`, `synthetic` | Explicit environment and provenance; synthetic stays synthetic through exports/derivations |
| `recordRefs` | Opaque authoritative record IDs, record types, internal revisions and publication/operation IDs; source patient/accession names never form storage keys |
| `sourceRevision`, `sourceSystemRef` | Original vendor revision as opaque value where supplied, distinct from internal revision; record absence explicitly, never fabricate |
| `sourceCommittedAt`, `artifactCreatedAt`, `archivedAt` | UTC timestamps with their different meanings; source timing/precision remains in the source record |
| `sha256`, `byteLength`, `mediaType` | Whole original byte-stream SHA-256, exact size and approved media type |
| `supersedes`, `evidenceRefs`, `producerVersion` | Explicit predecessor and pinned dependencies; renderer/template revision for generated artifacts |
| `retentionClass`, `policyVersion` | Policy reference; unapproved is explicit and blocks real-data operation, not an infinite-retention default |
| `archiveRef`, `archiveVersionRef` | Adapter-owned immutable locator and exact provider version; never use “latest” during recovery |

The encrypted manifest body holds sensitive relationships. S3 names, metadata,
tags, audit fields and error messages contain only opaque IDs, environment and
minimal operational values. SSE-S3 does not encrypt object metadata, so it is
not a place for patient names, marker values, clinical titles or accession IDs.
[Encryption documentation](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingServerSideEncryption.html).

Proposed key shape: `<environment>/artifacts/<opaque-id>/<internal-revision>/<opaque-copy-id>`;
manifest keys use their own opaque immutable IDs. Allocate/persist each opaque
copy ID once with the intent; retries reuse that exact key and operation ID,
rather than generating a fresh copy identity. A correction gets new bytes,
revision, key and manifest, linked to its predecessor. Do not reuse a key as the
business correction mechanism. S3 Versioning additionally protects against an
accidental overwrite; exact prior version IDs remain in receipts.
[Versioning behaviour](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html).

The artifact manifest pins its blob version. An independently stored recovery-set
index pins manifest versions and SHA-256 hashes, database checkpoint/export ID,
schema/migration versions and the set's completeness boundary. Never make a
manifest contain its own unknown S3 version or its own checksum. The next-level
index/receipt records those after upload; the recovery operator holds a verified
index receipt outside ordinary runtime authority. Each index is append-only.
A recovery set is complete only when all listed members verify. It is not an
atomic cross-cloud database snapshot unless the checkpoint protocol proves that.

Checksums detect corruption, not a malicious source inventing plausible content.
Cross-check provenance against the authoritative committed record and an earlier
independently retained checkpoint. Keep older known-good sets; do not simply
trust the newest manifest after an incident. Signing/stronger key custody can be
added inside the archive adapter/receipt service after review, without changing
blood-result or plan semantics.

## Delivery and recovery protocol

1. The relevant domain transaction records the immutable artifact reference and
   archive intent atomically with the accepted mutation, audit and idempotency
   receipt. Staging-only synthetic fixtures can exercise this before live hooks.
2. A separately deployed Node worker reads only eligible committed intents and
   exact source object versions using a narrowly scoped source reader. It cannot
   administer auth, grants, primary storage or the database. Source cleanup may
   not race a pending archive: retain the pinned source until verified recovery
   exists, under the approved lifecycle policy.
3. Compute SHA-256 and length while reading; reject mismatched revision, unknown
   environment, unapproved real-data retention class and incomplete provenance.
4. Upload using conditional creation (`If-None-Match: *`) with SSE-S3 and an
   explicit checksum. Save the returned version. For the first bounded adapter,
   use a documented size limit and single-part uploads; oversized input fails
   visibly. Multipart/large database exports require a later reviewed path.
   [Conditional-write support](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html).
5. Read back that exact version, recompute full SHA-256 and compare length and
   provenance before writing a manifest and its receipt. ETag is not the checksum
   contract; multipart composite checksums are not interchangeable with the full
   byte SHA-256. [Checksum rules](https://docs.aws.amazon.com/AmazonS3/latest/userguide/checking-object-integrity-upload.html).
6. Only record `verified` after the blob and manifest/index receipts are durable
   and verified. A timeout after upload is an unknown outcome, not an absent
   object. Reconcile the deterministic operation/artifact identity, exact bytes
   and known versions before retrying. A conflict quarantines the job. Never
   overwrite it to make a retry pass.
7. Keep fenced leases and bounded retries/backoff. Existing `reconciliation_required`
   work needs a deliberately designed CORE recovery path; no direct state edits
   or lease bypass. An orphaned uploaded blob is recoverable but not a verified
   completed set. Missing/failed intents and excessive pending age alert the
   recovery operator without putting health payloads into logs.
8. Restore into a new isolated destination. Verify checksum, source revision,
   environment, completeness and relationships. Produce an auditable restore
   report; restoring primary pointers is a separate authorised operation.
   Never resurrect an obsolete grant/session or make an old published review
   current merely because its bytes were recovered. On uncertain authority,
   keep protected access closed.

Archive outage must not silently change frozen publication rules or trigger
S3 read fallback. Operational protection remains pending/failed and release
recovery gates remain unsatisfied. Proposed artifact lag objective: five minutes
under normal load, to be validated and ratified in ARCH-05; it is not an achieved
RPO or a replacement for the separately approved database RPO <=5 minutes.

## AWS resource and permission design

Proposed region **eu-west-2 (London)**, aligning with UK preference. The current
Supabase staging project is Frankfurt; EU-to-UK copying needs the recorded data
flow/DPA/DPIA review before real data. This does not relocate the live database.
Use S3 Standard initially, with versioning enabled before the first write.
Use a dedicated archive account if an existing IMULAB security boundary permits;
otherwise an existing company AWS account is acceptable only if ordinary app
runtime/deployer administrators cannot assume archive administration roles.
Account/role separation must be proven, not inferred from different role names.

Minimum proposed resources: one private archive bucket per environment, one
separately permissioned audit destination (reuse a verified existing one if
available), narrowly scoped IAM roles and CloudTrail coverage. No new AWS compute,
network stack, queue, data platform or support plan is authorised by this design.
The Node worker needs a separate controlled execution environment outside the
application deployer's secret/process authority; that host is not yet verified.

Bucket controls:

- All four Block Public Access controls enabled; bucket-owner-enforced ownership,
  ACLs disabled, no website/access-point/public URL path. Account-level BPA where
  compatible with the verified existing estate; never alter other workloads by
  assumption. [BPA](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html).
- Explicit default SSE-S3 encryption, enforce approved AES256 upload mode and TLS;
  disallow alternate customer-supplied/arbitrary KMS keys that could make copies
  undecryptable. No customer-managed KMS key is required initially. Later key
  custody changes need key recovery/deletion separation and review, not domain
  rewrites. [S3 security controls](https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html).
- Versioning enabled, no data-expiration lifecycle, no replication of source
  deletion, no Object Lock enabled now. Existing versioned buckets support later
  Object Lock enablement; that enablement itself cannot be reversed. Explicit
  future approval must cover mode, periods, existing-version handling, legal
  holds, erasure treatment and custodian powers.
  [Object Lock configuration](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock-configure.html).

| Principal | Minimum authority / constraints |
|---|---|
| Ordinary Node API, mobile client, normal app deployer | No archive credential, read, write or delete; cannot assume/pass/edit archive roles, alter their trust, read worker secrets or deploy into its host |
| Archive worker | Scoped `s3:PutObject`, `s3:GetObject`, `s3:GetObjectVersion` for its environment's artifact/manifest prefix, and bounded prefix listing/version discovery for reconciliation; no wildcard buckets. Exact final permissions depend on tested adapter calls. No delete, ACL/tag mutation, retention, lifecycle, bucket/security or IAM authority. Short-lived role session preferred. |
| Recovery operator | MFA/federated read-only version listing and `GetObjectVersion` on approved recovery scope; write only to a separately authorised isolated restore destination. No archive deletion or routine bucket/IAM changes. |
| Retention/security custodian | Distinct controlled change authority; deletion only through an approved retention/erasure procedure with independent review and audit. Not available to worker/runtime. No standing unrestricted role delegated to the app team. |
| CloudTrail delivery / audit reader | Service writes only to its audit prefix with source-account/trail restrictions; security reviewer reads logs/digests; app/worker cannot delete or reconfigure them. |

Explicit deny controls must cover data destruction and the routes around it:
`DeleteObject`, `DeleteObjectVersion`, destructive lifecycle, versioning suspension,
bucket/policy/public-access/encryption/ownership changes, Object Lock/retention
changes, role/trust/permission-boundary changes, role passing and worker-secret
access. Review identity policies, resource policies, permission boundaries and
trust together; an explicit bucket deny is not a defence against an administrator
who can remove that policy. Provisioning/admin authority stays outside the
ordinary runtime/deployer boundary. A shared all-powerful cloud login fails
acceptance. Account root/security-custodian compromise remains a residual risk
without stronger independently controlled copies/retention; versioning is not WORM.
[Action-to-permission reference](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-with-s3-policy-actions.html).

## Audit, retention and cost policy

Enable CloudTrail management coverage and scoped S3 object read/write/delete data
events for archive/manifest access, with log-file integrity validation. Deliver
logs to the separate audit boundary. Verify relevant denied attempts in actual
logs; policy simulation alone is insufficient. Do not log report contents or
keys with patient identifiers. Log validation detects tampering but does not
prevent deletion by an administrator with the necessary authority.
[Data event coverage](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cloudtrail-logging.html),
[log integrity](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html).

**Lifecycle proposal, not configured:** keep the synthetic canary in Standard
until QA evidence is accepted, then perform an explicitly recorded synthetic
cleanup through the custodian. For real data, configure per-class finite retention
only after clinical/privacy/legal approval. Block real-data activation while
periods are undefined. Do not interpret disabled expiration during synthetic
validation as approval for indefinite clinical retention. Defer cold-tier
transitions until measured age/size/access and restore-time tests justify them;
keep manifests immediately available. Consider aborting incomplete multipart
uploads only when that feature exists and an operational timeout is agreed.
No guessed day count, retention lock or automatic version purge is installed.

[Cost and resource inventory](S3_ARCHIVE_COSTS.md) separates verified unit prices,
model assumptions and missing host/operations costs. Versions, manifests and audit
storage all count toward volume. Alert on protection lag, failed integrity, unusual
writes/denies and spend using an approved operational channel. Alerts are not an
automatic deletion policy.

## Threat and recovery model

| Failure / attacker | Protection and proof | Residual boundary |
|---|---|---|
| Primary object accidentally deleted or provider storage lost | Exact-version S3 read, independent manifest and isolated restore, verified SHA-256 | Only completed archive sets recover; pre-archive loss requires primary retention/retry controls |
| Normal runtime credential compromise | No S3/worker/admin permissions; negative tests for data deletion and privilege escalation | Attacker can corrupt future source data; checkpoints preserve older truth, not certify new clinical content |
| App deployment administrator compromise | Worker host, identity trust, secret and archive administration outside app deployment authority | Separation must hold across the actual hosting/IAM estate |
| Archive worker compromised | Append-only authority, conditional creation and no deletion/control changes; earlier versions and independent audit survive | Can append forged content or flood storage; restrict source scope, rate/cost limits and rotate/revoke credentials |
| Network truncation, corrupt source, unknown PUT outcome | SHA-256/readback, idempotency and explicit reconciliation | Hash alone is not source authenticity |
| Manifest or primary DB catalogue lost | Versioned manifests plus independently held recovery-set receipt, discoverable opaque IDs | Missing database checkpoint mapping may preclude a complete application restore |
| Restoring stale grants/reviews/plans | Isolated restore, revision-chain validation, current-authority reconciliation and deny-by-default cutover | Restoring files alone cannot establish identity/policy continuity |
| Archive-account administrator/root compromise | Separate administration, audit boundary and reviewed access | No claim of protection against every cloud administrator; future Object Lock/independent custody review required |
| UK-region archive outage | Primary service and archive in separate failure domains; explicit operator procedure | Single-region archive is not cross-region DR; no automatic failover or availability promise |

## Separate recommendation: PostgreSQL recovery copies

**Recommend independent encrypted recovery exports/backups for critical structured
history as a separate approved work item (ARCH-06).** Files alone cannot rebuild
lab revisions, comments, plans, consent events, audit and entitlement history.
Use a supported transaction-consistent export/backup including schema/migration
versions and restoration tooling. Include necessary relationships and revocation
history; exclude secrets, tokens and provider-owned auth internals unless an
explicit supported identity-recovery plan requires them. Encrypt before leaving
the trusted backup process where feasible, with decryption custody independent
of ordinary runtime and a rehearsed key-recovery procedure. S3 at-rest encryption
alone is not that independent key-custody design.

Do not run exports, copy managed internal schemas or add backup roles now. Determine
supported Supabase export/PITR access and restore fidelity first. Periodic logical
exports can protect history but **cannot be described as satisfying RPO <=5 minutes**
unless measured frequency, consistency and delivery prove it. Managed PITR/HA and
identity continuity remain independent obligations; lack of exportable WAL cannot
be concealed by an S3 upload. Measure full restore <=4 hours separately. Scope,
frequency, ciphertext sizing, recovery keys, retention and operator approval
must be costed before this expands the archive. This recommendation does not
settle the five-year platform decision.

## Acceptance state and next action

Design/TL scope confirmation complete. No managed S3 tests run, no recovery layer
accepted, no platform migration, no main merge and no production enablement.
The next useful demonstration is one synthetic report plus a corrected revision,
primary-file loss and verified exact-version restore, with real IAM denial proof.
The bounded test matrix is [S3_ARCHIVE_ACCEPTANCE.md](S3_ARCHIVE_ACCEPTANCE.md).
AWS account/access, IAM owner and backup/recovery operator are requested; no
secrets are requested in chat. These are provisioning prerequisites, not reasons
to repeat the broader platform review or pause eligible app work.
