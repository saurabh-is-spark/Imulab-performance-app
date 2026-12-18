# CORE-05: G1/G2 technical disposition

10 October 2026. Base `64eb38c71712de97152bbb6ef6878d70fe8fc556`;
frozen TL-02 `8b85aeac9c4516fd1c5d944c69f2667056fc67fb`.
Recorded evidence only; no tests, provider calls or new platform research.

## Decision

**Neither G1 nor G2 is closed, and no deployable solution for both is established
within the existing managed authorization.** Supabase remains selected. Retain
the frozen binding; do not implement the proposed hook-plus-in-transaction HTTP
check as a compliant replacement. The hook is a conditional G2 candidate, not a
G1 solution. This is a technical/evidence blocker, not a missing product choice.

Run7/QA establish online local revocation and A2/B isolation, not application SQL,
original session creation or global logout. Stable sample AMR and later inventory
do not change that. Preserve `OBSERVED_NOT_ACCEPTED`.

## G1 — transaction-current provider authority

D-02 requires `getUser` **before** the business transaction, then an exact
provider session/subject check **inside** it, alongside application state/fences.
D-03 prohibits network calls inside that transaction. A short receipt, additional
HTTP check, issuance-time claim or asynchronous mirror cannot substitute for the
SQL check. Moving `getUser` after BEGIN may defeat the existing pre-BEGIN race
schedule, but creates another gap after that HTTP observation and does not meet
the literal binding. Neither HTTP nor the existing SQL bridge promises atomic
provider logout through COMMIT or recall of already-admitted work.

The specified mechanism is `imulab_private.provider_session(uuid,uuid)`, with
three-column SELECT and a dedicated NOLOGIN/BYPASSRLS owner. Local implementation
was approved; **managed installation was not**. `dfc9108` records 92+8 local passes;
`975adda` adds four PG17.6 feasibility cases. Those demonstrate blockers: REVOKE
cannot subtract PUBLIC rights; an INVOKER label cannot establish harmless nested
authority; the matching local installer cannot remove its bootstrap ADMIN edge.
Run7's operator inventory SELECT does not establish runtime isolation.

**Smallest next technical input:** a supported procedure resolving precisely
bootstrap membership cleanup and effective PUBLIC/default/callable containment,
without provider-wide hardening or retained escalation. The recorded support
inquiry already asks these questions; no verified resolution appears in the
reviewed records. Do not resubmit it or request an unusable CREATE ROLE approval.
If feasible, limit changes to held, uninstalled
`imulab-backend/src/persistence/migrations/0004_provider_session_bridge.sql` and
its guard/preflight, preserving reviewed restrictions and prior migrations.
Managed role creation, three-column grants, ownership transfer and installation
require an exact reviewed operator plan/rollback and separate approval. Code
alone cannot authorize or fix the currently rejected managed configuration.

**Accepting proof:** a reviewed real SQL adapter/control, then online success →
pause before SQL → acknowledged provider-only logout → original-token online
denial → resume a new SQL admission/publication/replay boundary with the receipt
still under five seconds. Each must deny without unauthorized writes/effects.
Preserve permitted counterpart schedules/fences and safe 503/rollback on unknown
authority. Independent review must verify managed least privilege and cleanup;
an API-only repeat cannot pass G1.

## G2 — original session-start provenance; proposed token hook

The frozen anchor is **provider session** `created_at`, bound to the verified
session/subject, not user creation, latest sign-in, refresh `iat`, first API use
or AMR. Actual catalog evidence establishes a nullable timestamptz column, not
its supported lifecycle semantics. The bridge is the specified retrieval path
but shares G1's installation blocker; run7 adds no trusted anchor evidence.

TL supplied the supported hook mechanism: a Postgres Custom Access Token Hook
runs on issuance/refresh, with session/subject claims and Auth-role invocation.
**Conditionally plausible for G2 only:** one application-owned, fixed-search-path
SECURITY INVOKER hook could read exactly `id,user_id,created_at` for that input
pair and return an original-start claim subsequently signed by Auth. Missing,
null, mismatched or unavailable metadata must fail issuance, never invent an
anchor. No provider-schema writes, new session mirror or privileged runtime key.

**Required before claiming feasibility:** establish whether the original session
row exists and is visible when the initial hook runs, whether the same stored
creation time survives refresh/step-up, and whether that read/field contract is
supported across the selected provider version/flows. Hook support alone does
not guarantee ordering or provider-schema stability. A signed custom claim
authenticates its producer, not the correctness of an assumed source.

The conditional code delta is that one hook plus verification/persistence of its
issuer/sub/session-bound start claim. Claim-based retrieval requires TL binding
review/amendment; managed installation needs reviewed body/owner/ACLs, selective
Auth invocation grants and separate hook-enable approval. Neither releases
in-transaction HTTP nor removal of G1's check.

**Accepting G2 proof:** supported provenance/precision plus managed comparison to
the exact source row at initial issuance, refresh before/after first API use,
later A2 login, MFA step-up and restart; A1 stays anchored, a new session gets its
own anchor. Prove null/missing/wrong-pair failure, immutable persistence, delayed
first use and 30-minute idle/12-hour absolute equality denial with otherwise-valid
tokens. Distinguish deterministic local boundary checks from genuinely aged
managed sessions. Unchanged AMR or another short login run is insufficient.

## Approval versus evidence

Compatibility/ordering evidence and bounded design are engineering work, not a
request for the user to choose an implementation. Existing synthetic permission
does not release bridge privileges or a token hook. After feasibility/review,
seek approval for the exact managed action; changing a security guarantee needs
explicit contract/product review. No provider-selection reset, CORE-05 acceptance
or CORE-06/07/FE release follows. TL retains parser custody.

Basis: `docs/technical-lead/sprint/{E1_RUN7_RESULT,TL-02_PLATFORM_BINDING,
CORE_05_BRIDGE_DECISION,CORE05_LOCAL_BRIDGE_REVIEW,CORE05_MANAGED_FINDINGS,
CORE05_PROVIDER_QUERY}.md`; `docs/release/PLATFORM_E1_INDEPENDENT_REVIEW.md` and
`docs/release/PLATFORM_E1_RUN7_EVIDENCE_REVIEW_2026-10-10.md`. Hook proposal assessed
from TL's supplied documentation summary, not a new provider investigation.
