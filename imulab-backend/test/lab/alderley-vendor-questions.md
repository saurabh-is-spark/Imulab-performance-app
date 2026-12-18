# Alderley targeted vendor questions and mapping decisions

9 October 2026. Documentation-only follow-up against integration
`daf59572aeebcfef12344c7c0ae0c28a3c1c4f39`. The order shape is documented; the
authentication, synthetic-order permission and delivery guarantees below are not
settled. This list is prepared, not sent. No credential was accessed or requested.

## Evidence and remaining gaps

Sources: **Master** = supplied IT-INT-001 Systems Integration Master v1.0,
16 June 2026; **Intake** = supplied IT-INT-002 Systems Integration Intake Form
Imulab v1.1, finalized 9 June 2026. Master locators are printed PDF pages;
Intake locators are exact section headings, not inferred page numbers.

| Topic | Verified from supplied documents | Still unresolved |
| --- | --- | --- |
| Order API authentication | Master p.6, **API Integration**, promises a provisioned URI but specifies no API-key header/value format. Master pp.4-5, **SFTP Integration / Connection Information**, and Intake **Inbound Data** specify an RSA SSH key for SFTP only. | HTTP header name, raw versus prefixed key value, and any additional required authentication. Neither Bearer nor `x-api-key` is established. |
| Synthetic identifiers and panel | Master p.6 requires unique `sampleID` and rejects existing IDs. Master p.7, order continuation, permits panel mnemonics or biomarker codes joined with `+`; Intake **Data Choice** offers both. Master p.5 depicts SFTP `test/` and `prod/` folders. | Reserved API test sample namespace, uniqueness scope/format, approved dummy panel and API data isolation. SFTP folders do not establish API sandbox behaviour. |
| Charges | Neither Master **API Integration / Orders Payload** (pp.6-7) nor Intake **Inbound Data / Data Choice** promises free or non-processing dummy orders. | Whether submissions create chargeable work and what agreed process prevents it. |
| Callback authentication | Master p.6 describes pushing results; p.7 **Status Payload** says status notifications require opt-in. Intake **Arrival Notification** offers an API address; **Results** offers JSON over API. None specifies callback authentication. | Supported credentials/signatures, exact header format and verification procedure. No callback security agreement follows from transport selection. |
| Acknowledgement and retry | Master p.6 **Orders Payload** specifies HTTP 201 and unspecified error information. Master pp.9-10 **GET Function** documents `barcode` queries and a `records` example containing order/status metadata. | 201 body, duplicate HTTP/error format, timeout reconciliation, callback ACK status/body, retry timing/limits and recovery. The GET example does not establish structured-result recovery. |
| Partial/final/correction identity | Master p.7 calls status `id` an ignorable internal tracker. Master p.8 **Results Payload** gives `sampleID`, times and analyte blocks; `biomarkerId` is the LIMS mnemonic. Master p.10 describes `statuscode:3` as complete. Intake **Returned Information** supplies SampleID/PID but no revision scheme. | Stable delivery/report/revision/observation identity, partial/final/corrected state, correction ordering/targets and withdrawal semantics. Completion is not a correction revision. |

The [current handoff](../../../docs/technical-lead/sprint/ALDERLEY_TEST_HANDOFF_2026-10-09.md),
**New vendor inputs / Reconciliation with existing work**, records a supplied
order address, sender IP and willingness to process test requests. These are
reported vendor inputs, not executed evidence of authentication, isolation or
non-chargeability. Endpoint/IP values are intentionally not repeated here.
The [existing pack](../../../docs/technical-lead/lab-integration/alderley/PACK_CONTENT.txt),
**Details to confirm before report delivery**, items 1-4 and 7, already requests
these guarantees; IMULAB proposals/examples are not supplier answers.

## Redacted vendor question list

1. For the order endpoint already supplied, what exact API-key header name and
   value format are required? Provide an example with the key replaced by
   `[REDACTED]`; please do not resend the credential.
2. Which synthetic sample-ID prefix/format and test-panel mnemonic or marker
   combination may we use? Confirm uniqueness scope and API test-data isolation;
   our pack's sample ID and BIC+CL combination are illustrative, not reserved.
3. Will these dummy submissions create any chargeable laboratory work? Please
   confirm the non-chargeable test arrangement and any required marking/process
   before submission.
4. What authentication can your sender apply to our status and results callbacks?
   Supply the supported header/signature format and verification procedure using
   placeholders only. Our tested callback address will follow separately.
5. What are the order 201 body and duplicate error status/body, and how should an
   ambiguous order timeout be reconciled before retry? Separately specify callback
   success/error ACKs, timeout, retry schedule/limit and recovery after exhaustion.
6. How are partial, final and corrected reports identified, ordered and linked?
   Supply synthetic original/replay/correction examples showing supported event,
   report, revision and observation identities, including replacement/withdrawal
   targets. If JSON lacks these, describe your supported alternative procedure.

## Implementable mapping decisions without inventing behaviour

- Reuse [01-order.json](../../../docs/technical-lead/lab-integration/alderley/examples/01-order.json):
  `sampleID`, `testPanel`, `firstName`, `lastName`, `Gender`, `DOB`, `sampleTaken`.
  Preserve casing and the documented `+` composition (Master pp.6-7). Allocation
  of the actual synthetic ID/panel remains conditional on answers 2-3.
- Retain `sampleID` for orders/results and lowercase `sampleid` for status/GET
  wire messages (Master pp.6-10). Link through the pre-registered local accession,
  as required by the pack's **Field mapping**; this is IMULAB's linkage requirement,
  not evidence that the vendor enforces it.
- Treat documented 201 as order-request success only (Master p.6), not callback
  acceptance, report ingestion or confirmation of no charge. Do not assume a
  vendor 409 or auto-resubmit after timeout; the handoff requires reconciliation.
- Keep status `id` as tracker metadata and `biomarkerId` as an analyte mnemonic
  (Master pp.7-8), not replay/revision/observation-instance keys. Do not derive
  correction order from timestamps or `statuscode:3`, or add unsupported wire
  fields. Answers 5-6 remain prerequisites for automatic replay/correction handling.
- Leave future authentication bindings unselected. Neither the prototype Bearer
  header nor the AWS URL proves a scheme; the supplied IP is not authentication
  (**Reconciliation with existing work**, handoff). Do not probe alternate headers
  or undocumented GETs, install credentials, or enable a receiver.

Only this file changes. Source pages/sections and existing pack examples were
checked locally; no runtime edits, tests, vendor calls/messages or credential
lookups were needed. This does not release LAB dependencies, callbacks, staging,
managed identity or a live/synthetic order execution.
