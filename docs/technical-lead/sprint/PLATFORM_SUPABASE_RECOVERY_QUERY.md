# Supabase recovery and operations quotation request

Prepared 2 October 2026 under the user's authorization to obtain quotations for
the five-year platform decision. This is separate from the existing CORE-05
session-bridge inquiry. Minimum non-secret context only; no diagnostics access,
attachments, credentials, source code or customer data. No purchase or project
configuration change is requested. Submitted 2 October 2026; dashboard confirmed "Support request sent" and
reply to hello@imulab.co. No ticket number was displayed. Exact confirmation
is recorded in evidence/platform-e1/recovery-query-submission.json. No quote
or technical response has yet been received.

## Message

Subject: Supported UK/EU recovery topology and support quotation for IMULAB

We are assessing Supabase Auth, PostgreSQL and Storage behind an authoritative
Node API for a five-year platform decision. We currently have an isolated
synthetic staging project; this request does not authorize changes to it.

Please provide the supported production architecture, documented limitations
and itemized incremental pricing for these requirements:

- UK primary where practical; UK/EU/EEA disaster-recovery copies and services.
- Database RPO no worse than 5 minutes and RTO no worse than 4 hours. Please
  distinguish AZ failure, corruption/operator error and regional outage, and
  identify any scenario requiring a different commitment or customer procedure.
- AZ resilience is preferred. We do not require initial global active-active,
  automatic cross-region failover or zero downtime.
- Separate, recoverable Storage object bytes and version/checksum manifests;
  database-only backup is insufficient.
- Independent database/object/audit copies outside ordinary application runtime
  and runtime-administrator deletion authority, with configurable finite retention.
- Separately documented Auth outage/recovery behavior, including sessions/MFA
  and application revocations; database availability is not identity availability.
- Managed-service support, escalation hours, incident response targets, support
  scope/exclusions, and any plan needed for the above controls. Customer-controlled
  encryption keys are not a default launch requirement.

For comparison, our illustrative scenarios are 1k / 10k / 100k monthly active
users, PostgreSQL data 20 / 100 / 1,000 GB and private objects 100 / 500 / 5,000 GB.
Illustrative external transfer is 100 / 1,000 / 10,000 GB per month; peak
protected human API traffic is 20 / 100 / 500 requests per second.
These are planning scenarios, not current usage or a purchase commitment. Please
identify any additional sizing inputs needed for a meaningful quote and separate
service charges from onboarding, operations, egress and support allowances.

Please link the supported implementation documentation, specify the regions and
provider/customer responsibilities, and distinguish contractual commitments from
best-effort estimates. We will independently test recovery before production.
Please do not enable add-ons, grant project access, change configuration or
purchase services in response to this inquiry.
