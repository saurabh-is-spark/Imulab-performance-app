# Alderley test connection and athlete-session priority

9 October 2026. TL record of new user-supplied vendor information. No vendor call, order, callback exposure, credential installation or runtime acceptance is recorded by this document.

## Current direction

The user has parked remote sharing of the sculpture preview. The next athlete trial should exercise the full agreed session rather than a stand-alone visual test. Preserve the approved editorial direction and the existing milestone, contracts, ownership and release gates. Two prospective athlete testers are identified by the user; no invitations or real-data trial are released.

Supabase remains the selected live-platform direction. Alderley is primary. Optional future Inuvi and historical migration assessment remain separate. Symphony is not a prerequisite for the existing specialist workflow.

## New vendor inputs

- Order address: `https://hppcb8osge.execute-api.eu-west-2.amazonaws.com/dev/orders/imulab`
- Vendor-provided response source IP: `62.64.230.90`
- The forwarded message says Alderley is ready to receive test requests immediately and will process them.
- An API key was supplied separately in the conversation. The user explicitly authorises using that key for this Alderley test connection and prohibits sharing it elsewhere. Its value is deliberately absent from this record, source, fixtures, logs, agent instructions and evidence. No replacement is made a prerequisite merely because rotation was recommended.

These are supplied vendor facts, not independently executed service evidence. A `/dev/` path and willingness to receive test requests do not establish data isolation, charge treatment, permitted test-panel/sample identifiers or authentication header syntax.

## Reconciliation with existing work

The source master v1.0 page 6 and the existing `examples/01-order.json` already provide the seven required order fields. Reuse that mapping; do not invent another JSON contract or repeat the integration-pack work. `sampleID` must be unique and success is documented as HTTP 201. The example BIC+CL panel and IMU000000001 sample are illustrative, not a newly reserved vendor test order.

The current prototype adapter sends an `Authorization: Bearer` header. Neither the supplied master nor the new message confirms that assumption. Do not infer `x-api-key` solely from the AWS URL, send the key in several headers, or try undocumented authenticated GETs that could return records. Obtain the exact supported header or a redacted vendor example before sending a complete order.

The supplied source IP is useful input to reviewed ingress configuration, not proof of caller authenticity. Callback authentication, trusted proxy handling, acknowledgement/retry behaviour and partial/final/correction identity remain unresolved. The prototype's missing-secret webhook acceptance is not an approved receiver. No public callback address is currently released.

The existing synthetic order is the reviewable starting payload:

`docs/technical-lead/lab-integration/alderley/examples/01-order.json`

Before the first submission, record the agreed synthetic sample identifier, permitted test panel, synthetic collection time, exact endpoint/authentication scheme and protected credential reference. Submit once under a bounded release, record a sanitised acknowledgement, and reconcile an ambiguous outcome before any retry. Do not treat an outbound order acknowledgement as accepted report ingestion or a complete athlete journey.

## Small vendor follow-up, prepared but not sent

> Thank you. Before our first synthetic order, please confirm the exact API-key header and value format, and the test panel/sample-ID convention you want us to use. Please also confirm that dummy submissions to this endpoint will not create chargeable laboratory work. For your responses, what authentication do you support on our status/results callbacks? We will provide our tested callback address separately.

This does not replace the existing correction/replay/time-zone/catalogue questions in the integration pack. No external message is authorised by this draft alone.

## Current execution

CORE's existing specialist task has received one explicit resumption of its already authorised test-only E1 harness release. Its actual 9 October turn `01a12016-d4fc-78f1-be93-edb740df74e1` reports the clean checkout and completed QA-protocol inspection, with a completed command marker and active harness implementation. This establishes actual start, not delivery or acceptance. Editable scope remains `imulab-backend/test/core/platform-e1/**`; managed execution, runtime, shared contracts, migrations and privilege changes are excluded.

CORE delivery must receive independent QA/TL review before the managed synthetic identity checkpoint. Existing order: CORE-05 managed proof, CORE-06 policy, CORE-07 transport, CORE-08 profile with FE-02/03 and applicable QA/build checks. Blood ingestion, authored review, plan/response, coach revocation and corrected history retain the exact ticket dependencies in `ATHLETE_JOURNEY_MILESTONE.md`. FE-02 remains held until CORE-07 is accepted.

Credential binding for managed probes and the eventual lab runner remains to be verified. Provisioner authority must stay outside the application/probe authority. No secret is requested again in chat and no unreviewed credentials are placed in the Expo client or repository.

No new spending, deployment, lab order, real patient data, main merge or production action occurred during this reconciliation.

## CORE execution update

The actual CORE turn subsequently failed on execution usage after 433.930 seconds. TL preserved the four owner-authored files unchanged at `14f5c87e15ce87b1e374425cb25f791c37617cfb` on `codex/sprint-core-e1`. All 15 local tests pass, and the three offline observation modes run with zero managed calls. Independent QA turn `01a12022-4460-7041-affe-bb88f64859c2` subsequently found three P2 issues, now corrected at `001bf27` and cleared by eight unchanged QA probe groups at `e2073dc`. Corrected integration `89f39f0` passes all 15 harness tests and is accepted for test-only preparation. Managed execution and CORE-05 remain unaccepted. No CORE retry or lab request was issued.
