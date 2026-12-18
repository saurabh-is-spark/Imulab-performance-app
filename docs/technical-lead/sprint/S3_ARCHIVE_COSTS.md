# S3 archive — resource gate and cost model

4 October 2026. No AWS resource created or spending incurred by this work.
Amounts below are USD before taxes; no currency conversion or free credit assumed.

## Verified versus missing

| Requirement before creation | Current record |
|---|---|
| Existing usable IMULAB AWS account | **Unverified.** Read-only local inventory found no AWS CLI, ~/.aws/config, ~/.aws/credentials or AWS credential environment variables. This does not establish that no company account exists. User asked for non-secret account reference. |
| AWS region | Proposed London `eu-west-2`; UK preference. No region change applied elsewhere. |
| Initial environment / data | Separate synthetic staging archive only; no live patient data. |
| Archive IAM/security owner | **Unassigned**; needs named company owner and verified administrative separation. |
| Backup/recovery operator and escalation | **Unassigned**; needs named primary and backup. TL designs/reviews; that does not automatically create 24/7 operational ownership. |
| Worker host and credential mechanism | **Unverified**; separate controlled Node process required, with approved short-lived credentials or protected secret mechanism outside app deployment authority. No AWS compute requested. |
| Expected measured volume | Not available. Planning scenarios below; count all versions/manifests/audit, not just latest reports. |
| Provisioning gate | Account, roles/trust, worker boundary, scope and estimate must be recorded/verified before chargeable creation. No new account, support plan or general AWS stack assumed. |

## Public unit prices checked

AWS London regional price list retrieved 4 October 2026; published
`2026-09-28T23:04:16Z`. [Official regional price list](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/eu-west-2/index.json).

| Item | Price | AWS identifier |
|---|---:|---|
| S3 Standard, first 50 TB | $0.024 per GB-month | DV3FSFEQ3QM4J6VP / EUW2-TimedStorage-ByteHrs |
| PUT/COPY/POST/LIST | $0.0053 per 1,000 | CXT6934AJ2W6U8P9 / EUW2-Requests-Tier1 |
| GET/other Tier2 requests | $0.00042 per 1,000 | 3D99223WSVTX96UP / EUW2-Requests-Tier2 |
| CloudTrail data events delivered to S3 | $0.10 per 100,000 | [CloudTrail pricing](https://aws.amazon.com/cloudtrail/pricing/) |
| SSE-S3 | No additional encryption fee | [SSE-S3 pricing note](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingServerSideEncryption.html) |

First copy of CloudTrail management events delivered to S3 has no event delivery
charge; duplicate trail copies may cost extra. Check existing trail coverage
before adding one. S3 audit storage/requests still incur charges. No CloudTrail
Lake, CloudWatch ingestion, KMS key or extra analytics service is included.

## Planning examples, not a quote or an approved budget

Full-month retained storage, including every protected revision. PUT counts
include manifests/indexes and assumed audit delivery writes; GET includes integrity
readback. Data events are an aggregate planning allowance. Real event/log counts
must be measured during the canary.

| Scenario | Artifact + audit GB-month | PUT/LIST | GET | Data events | S3 + CloudTrail subtotal/month |
|---|---:|---:|---:|---:|---:|
| Synthetic canary ceiling assumption | 1 + 0.1 | 1,000 | 2,000 | 3,000 | **$0.036** |
| Initial small archive assumption | 10 + 1 | 10,000 | 10,000 | 20,000 | **$0.341** |
| Larger retained archive illustration | 100 + 5 | 10,000 | 20,000 | 30,000 | **$2.611** |
| 1 TB class illustration | 1,024 + 10 | 100,000 | 200,000 | 300,000 | **$25.730** |

Formula: `GB * 0.024 + PUT * 0.0000053 + GET * 0.00000042 + dataEvents * 0.000001`.
These small object-service subtotals must not be presented as the complete system
cost. A proposed initial **$5/month object/audit budget alert** gives headroom at
the small scenario; it is a notification threshold, not a billing cap or purchase.

**Additional amounts unknown:** worker hosting, existing source-provider egress,
S3 internet recovery/readback egress once any account-wide allowance is exhausted,
operational monitoring/alerting arrangements, independent operator time, support,
future backup-export volume/key custody and taxes. Ingress to S3 itself is free,
but the sending provider may charge. Use [S3 transfer pricing](https://aws.amazon.com/s3/pricing/)
and actual source-plan terms in the provisioning record. No assumption that a
worker in Frankfurt or a daily full readback is free. A one-off full recovery
exercise is separately metered and recorded.

Monthly growth depends on retention and correction rate: e.g. 1,000 reports/month
at an assumed 2 MiB each produce about 1.95 GiB/month before corrections, manifests
and audits. This is an illustration, not a volume commitment. Undefined retention
makes a five-year storage total unknowable. Select finite approved classes before
real-data operation; do not invent a purge schedule to make this estimate smaller.

## Cost controls proposed

Start with Standard and a bounded synthetic dataset. Review usage after the canary;
set owner-visible spend/volume/protection-lag alerts through approved channels.
No cold-tier transition, replication, automatic expiration, permanent retention
or broad recurring service is installed. Measure restore frequency/latency and
minimum storage-duration/retrieval charges before considering a colder class.
Architecture/QA work is coding effort, separate from infrastructure. Task-specific
agent monetary usage and any external operations quote are not available here;
no invented total, credit purchase or completion-date forecast is supplied.
