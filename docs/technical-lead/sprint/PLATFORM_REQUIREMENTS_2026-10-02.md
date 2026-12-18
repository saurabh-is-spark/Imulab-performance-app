# Five-year platform requirements — approved business decision

Recorded 2 October 2026 from the user's supplied approval. This supersedes the
unanswered business portions of E2/E3/E4 in the 1 October architecture review.
It authorizes bounded E1 evidence work; it does not select a provider, accept
CORE-05, amend frozen TL-02 1.0.0, or authorize production/resources/purchases.

Approval source: user-supplied `Pasted text.txt`, SHA-256 `1fd8f0e943a2c9f10d0214965dd3e22573f407705d242d513066079ab6529ce2`.
The full supplied instruction below is preserved verbatim. Its final decision
standard requires evidence and independent QA/red-team review before
provider-specific implementation resumes. The decision remains pending while
that evidence is incomplete; no "migrate after Pilot" recommendation is allowed.

## Execution reconciliation

| Gate | Business decision | Technical evidence still required | Owner |
|---|---|---|---|
| E1 identity | Supported Supabase first; synthetic existing staging permitted; Cognito equivalent if Supabase cannot meet guarantees cleanly | Frozen-guarantee mapping, managed lifecycle/adversarial runs, QA independent review; any changed semantics explicitly reviewed | CORE, QA, TL |
| E2 recovery/residency | UK primary where practical; UK/EU/EEA DR; DB RPO ≤5 minutes/RTO ≤4 hours; separate file and identity recovery | Concrete topology, provider commitments, independent file copies, restoration sequence and timed drills; identity continuity tested separately | TL, QA, provider support |
| E3 history/keys | Immutable application history plus independent copies; configurable finite retention; customer-controlled keys not mandatory by default | Prove runtime/admin blast-radius limits and recovery-copy authority; document key separation; approved legal/clinical retention and erasure policy before real-data production | TL, QA; privacy/clinical/legal policy owners before production |
| E4 operations | Managed-first, accountable owner + secondary, monitoring/runbooks/drills; quotation work authorized | Named operational coverage, actual comparable quotes/SLA exclusions, escalation and realistic five-year cost; no contract purchase without quote approval | TL, future accountable ops owner/support providers |

No repeat approval is needed for these baseline requirements. Unknown provider
capability and price are technical/commercial evidence gaps, not unanswered
business preferences. Named operations and privacy/clinical/legal owners remain
production prerequisites, not excuses to stop this review.

Current bounded work is in [PLATFORM_E1_EXECUTION.md](PLATFORM_E1_EXECUTION.md).
The historical comparison remains in
[PLATFORM_ARCHITECTURE_REVIEW_2026-10-01.md](PLATFORM_ARCHITECTURE_REVIEW_2026-10-01.md).

## Exact user instruction

I approve the following business and operational requirements for the five-year IMULAB platform decision.

These decisions are intended to close the business-owned portions of E2, E3 and E4 and authorise the technical evidence work for E1.

They do NOT select Supabase or AWS yet.

E1 — IDENTITY / SECURITY

Proceed with the provider-neutral identity review and managed evidence gathering.

Priority order:

1. Evaluate the documented bridge-free Supabase design using supported APIs, including online current-user/session verification.
2. Prove it against the existing frozen IMULAB guarantees rather than weakening those guarantees to fit the provider.
3. QA must independently verify the evidence.
4. If Supabase cannot satisfy the required guarantees cleanly through supported mechanisms, then construct and test the equivalent Cognito design before recommending a switch.

You may use synthetic staging identities and the existing staging project for bounded verification.

Do NOT:
- use real customer data
- enable public signup
- enable real outbound email
- modify provider-owned schemas
- introduce broad runtime/admin privileges
- weaken immediate application revocation
- weaken subject/account isolation
- change frozen semantics without explicit review

Any consequential managed privilege/security change outside the already approved staging boundary must return for specific approval.

E2 — RECOVERY / RESIDENCY

Approved production service target:

- Primary production data should be hosted in the UK where practical.
- UK and EU/EEA may be used for approved disaster-recovery copies/services where necessary, subject to appropriate privacy/DPA/DPIA documentation.
- Do not require UK-only infrastructure if that materially damages resilience without a legal requirement.

Database target:

- RPO: no worse than 5 minutes
- RTO: no worse than 4 hours

Files/reports:

- must have independently documented backup/recovery
- database backup alone is not sufficient
- recovery must be tested

Identity:

- identity-provider failure must have documented recovery/continuity behaviour
- do not claim database HA means identity HA

During uncertain authorization/recovery state:

- fail closed
- do not expose protected health/performance information

AZ-level resilience is preferred for production.

We do NOT require zero downtime, active-active global architecture or automatic cross-region failover at initial launch.

Those may be introduced later if measured usage/business requirements justify them.

E3 — RETENTION / ADMINISTRATOR THREAT MODEL / KEYS

IMULAB requires:

1. Application-level immutable/versioned history for:
   - laboratory results
   - corrections
   - published reviewer commentary
   - plan versions
   - consent/grant events
   - material entitlement/payment events
   - security/audit events

2. Independent recovery/audit copies must exist outside the ordinary application runtime authority.

A compromised or mistaken application/runtime administrator must not be able to silently destroy every recoverable copy of important history.

3. Do NOT implement indefinite retention by default.

Retention periods must be configurable and a formal privacy/clinical/legal retention schedule must be approved before production with real customer data.

4. Customer-controlled encryption keys are NOT a mandatory launch requirement unless the security/privacy review establishes a specific legal or contractual need.

However:
- secrets and encryption responsibilities must be clearly separated
- runtime services must not have unrestricted key/backup authority
- architecture should not prevent stronger key custody later without a wholesale application rewrite

5. Deletion/erasure requests must not silently rewrite historical clinical/audit records where lawful retention obligations require preservation. Privacy/legal policy must define the exact treatment before production.

E4 — OPERATIONS

Use a managed-service-first operating model.

IMULAB must have, before production with real customers:

- one named accountable production operations owner
- one secondary/backup escalation path
- 24/7 automated monitoring and alerting
- documented incident procedures
- backup/recovery runbooks
- periodic recovery drills
- security/access review
- provider status/escalation procedures

IMULAB does NOT need to employ a large internal DevOps team at launch.

The operating model may use:
- managed cloud services
- the Technical Lead/development team
- an external specialist support/on-call provider where appropriate

The architecture recommendation must include the realistic operating burden and cost of each option.

You are authorised to obtain quotations and model the necessary support/operations budget.

Do not purchase a new support contract, Enterprise cloud plan or other material recurring service without presenting the actual quote and justification first.

DECISION STANDARD

Once E1 evidence is complete and E2–E4 are assessed against these approved requirements, issue a final recommendation:

STAY ON SUPABASE FOR FIVE YEARS

or

SWITCH TO AWS NOW FOR FIVE YEARS

Do not recommend:
“Supabase for now and migrate later.”

Do not allow sunk cost or pilot schedule to determine the result.

The winning architecture must meet the requirements above and be one we are prepared to operate as IMULAB grows internationally.

If both meet the requirements, choose the architecture with the lower total combination of:
- security risk
- operational burden
- engineering complexity
- five-year cost
- migration/lock-in risk

while preserving the strongest product-development velocity.

Record the final evidence and independent QA/red-team review before provider-specific implementation resumes.
