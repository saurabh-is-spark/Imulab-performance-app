# Alderley vendor answers, 3 November 2026

Source: email from Ellis Derbyshire, Alderley Lighthouse Labs, 3 November 2026 12:28, replying to the user's note that proposed the synthetic sample identifier and the order codes and asked the follow-up questions recorded on 2 November. The reply was forwarded by the user in chat on 4 November. Vendor statements are recorded as supplied facts, not independently verified. **The email also contained a replacement order API key. It is deliberately absent from this note, the repository and every other record; see "Credential handling".**

## What the reply settles

| Topic | Vendor answer | Effect on the records |
| --- | --- | --- |
| Sample identifier and order codes | "This sample ID and set of order codes should be OK for our system to handle." | The synthetic prefix and the panel codes the user sent are accepted by Alderley. They remain unconfirmed for ApoB, zinc and copper only if those codes were not in the note sent; TL to confirm with the user which codes went out. |
| Callback source address | `62.64.230.90` is their only address for return messages. | Confirms the 9 October figure. `ALDERLEY_CALLBACK_IPS` is that single address. Shared-secret header plus this allowlist (the 2 November recommendation) stands. |
| Delivery schedule and retry | Result messages for a receiver are batched and sent on a schedule, typically every 30 to 60 minutes. A message that does not get a 2xx response is held and retried at the next run, repeating until it succeeds. They log every status code per message per attempt. | Our ingress already behaves correctly against this: stored, duplicate and quarantined deliveries all answer 2xx, so a quarantined or replayed message is not resent forever; only storage, conflict or switched-off integration failures fail the request, which is when a retry is wanted. Results are not instant: the phone's "results ready" moment can lag the laboratory's validation by up to an hour. The waiting-state and notification boards remain correct; copy should not promise real-time delivery. |
| Timestamps | LIMS result timestamps are local time, currently UTC+0 with no zone suffix; Alderley intends to make them UTC only in future. | The example `processedAt` is `2026-10-23T16:28:00`, a naive timestamp. Our result-time ordering parses it with `Date.parse`, which treats a naive string as the server's local time. Ordering within a sample is still consistent, but the stored ISO label depends on the server's zone. Follow-up F1 below: the adapter should treat a naive Alderley timestamp as UTC explicitly. |
| Example result JSON | Supplied: `sampleID`, `processedAt`, `sampleTakenAt`, `patientDetails` (dateOfBirth, sex, firstName, lastName), `biomarkerResults` rows with `biomarkerId`, `biomarkerName`, `result` (string), `unit`, `interpretation`, `interpretationRule`. | Identical field set to `docs/technical-lead/lab-integration/alderley/examples/03-results.json`, which the adapter and the 2 November fixtures already use. Differences: the vendor's example `sampleID` is an eight-digit number (ours is alphanumeric, which the accession rule accepts); `processedAt` carries seconds. Nothing to change in the parser. The two example codes `OEST` and `ALB` are already in the marker map. |

## Still open with Alderley

1. Codes for ApoB, zinc and copper, if not among the codes they accepted.
2. Whether `interpretation` is ever sent empty or with codes other than N, L, H (the adapter maps a documented set and falls back to the rule text).
3. Non-201 error bodies for orders; cancellation or withdrawal of a sample; what the GET function returns.
4. Homocysteine interval and separation requirements, when it is reinstated.

## Credential handling

The replacement key arrived in an email the user then pasted into chat. It must go only into the user's shell as `ALDERLEY_API_KEY` for the bounded first order, never into source, documents, logs, Git or the app bundle. Because it has now been in a chat transcript, TL recommends asking Alderley for a further replacement before any live (non-test) use. The first synthetic order remains HELD under `LAB06_FIRST_ORDER_PROPOSAL_20261102.md`: its gates were the replacement key (now received), confirmation of prefix and panel (now received), the environment values set only in the shell, a compared dry run, and a specific written yes naming the approver.

## Engineering follow-ups

- F1 (CORE, small): in `src/lab/adapters/alderley.mjs`, when `processedAt` or `sampleTakenAt` has no zone suffix, append `Z` before it reaches `deliveryIdentity`, and record the rule as vendor-stated (local time equals UTC today). Independent QA with a fixture whose naive and suffixed forms order identically.
- F2 (DESIGN copy): results arrive in batches up to an hour after validation; no screen should say "the moment" results are ready. The 15-Awaiting board's "We will notify you the moment the results are ready" should become "as soon as the laboratory releases them".
