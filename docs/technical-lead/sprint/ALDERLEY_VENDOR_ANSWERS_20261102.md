# Alderley vendor answers, 2 November 2026

Source: email from Ellis Derbyshire, Integration Engineer, Alderley Lighthouse Labs, replying on 2 November 2026 to the six prepared questions (`imulab-backend/test/lab/alderley-vendor-questions.md`), which the user sent at 15:23 the same day. The reply text was forwarded by the user in chat and is paraphrased here; vendor statements are recorded as supplied facts, not independently verified. No credential appears in this document. Example result JSONs were promised in a follow-up and have not yet arrived.

## Answers against the six questions

| # | Question | Vendor answer | Settled | Still open |
| --- | --- | --- | --- | --- |
| 1 | API-key header and format | Header name `x-api-key`. | Yes. The prototype adapter's `Authorization: Bearer` assumption is wrong and must change. | Whether the raw key is the value (implied, not stated). |
| 2 | Test sample IDs and panels, isolation | No format preference. `sampleID` up to about 64 characters, `testPanel` up to about 500. Avoid special characters because of HL7 encoding; `-` is fine. Test data is isolated: development database, separate file storage and a separate LIMS, accessible only to their IT and canary testers. | Yes. | We still choose our own synthetic prefix; it should be clearly non-barcode-like and recorded before the first order. |
| 3 | Charges | Billing is taken only from live systems; test messages never generate chargeable work. | Yes. | None. |
| 4 | Callback authentication | They support an API key, a shared secret, or IP allowlisting, or a combination, and configure to the customer's choice. | Partly: the menu is known. | IMULAB must choose and specify. Recommendation below. The sender IP `62.64.230.90` (9 October) is one input. |
| 5 | Acknowledgement, duplicates, retry | Orders with an existing `sampleID` are refused, so resubmitting after a timeout is safe. Limits: 100 requests per second, 10,000 per month, 429 beyond. 201 body: `{"status":201,"message":"Order created succesfully","sampleID":"..."}`. 409 body: `{"status":409,"message":"Order with SampleID ... already exists"}`. | Order side: yes. Idempotency is by `sampleID` at the vendor. | Callback side: nothing said about what acknowledgement they expect from our endpoint, their retry schedule or what happens after exhaustion. Other error bodies (400, 401, 403, 5xx) not given. |
| 6 | Partial, final, corrected results | Results are sent only after a lab scientist validates all analytes (HL7 `CM`, complete). Partial results are not stored, processed or reported today; planned for the new year. There is no revision number or identifier in the JSON. A repeat or correction arrives as an identical-shaped message with all results, not only the amended ones, and a later result time. The lab tells the customer before sending an updated result. | The vendor's stated mechanism is now documented: the pair (`sampleID`, result time) identifies a delivery, and a later result time for the same sample supersedes the earlier one, carrying the complete result set. | No machine-readable correction flag or withdrawal; ordering relies on the result time; the human notice is out of band. Example JSONs pending. |

## What this changes in the records

- The handover instruction "do not manufacture correction order from timestamps" was written because no vendor rule existed. A vendor rule now exists: result time orders deliveries for a sample. LAB-05 may use it, provided the rule is recorded as vendor-stated, every delivery is retained with its result time, a later delivery replaces the earlier one as current without deleting it, an equal or earlier result time is treated as a replay, and the absence of partial results is enforced rather than assumed.
- Question 1 closes a defect: `src/lab/adapters/alderley.mjs` sends `Authorization: Bearer`; it must send `x-api-key`.
- Question 3 removes the cost barrier to a first synthetic order. It does not remove the other gates: authenticated ingress (LAB-04), durable storage (LAB-05), authorization (CORE-06) and a bounded release.
- Question 5's monthly limit of 10,000 is a budget to respect in tests; replay tests must not hammer the live test endpoint.

## Recommendation for question 4, for TL decision

Choose a shared secret in a header on our callback endpoint, verified with a constant-time comparison, plus IP allowlisting of `62.64.230.90` as a second check, and reject anything missing either. Rotate the secret through the same server-side mechanism as the order key. Do not reuse the order API key for callbacks. This needs the user to tell Alderley the header name and share the secret privately once the receiver exists.

## Credential handling

The order API key was supplied privately on 9 October and again appeared in chat on 2 November when the user re-pasted the vendor's original message. It is not in this repository. Because it has been in a chat, asking Alderley for a replacement before live use is recommended. When needed, it goes into a Git-ignored local environment file read by the server (`ALDERLEY_API_KEY`), never into source, documents or the app bundle.

## Follow-ups

1. Await the example result JSONs and compare them with `docs/technical-lead/lab-integration/alderley/examples/03-results.json`.
2. Ask, when convenient: callback acknowledgement expected, retry schedule and limit; whether the result time is UTC or local; the non-201 error bodies; how a sample is cancelled or withdrawn; whether the GET function returns structured results or only status.
3. Record IMULAB's chosen synthetic sample prefix and test panel before the first order.
