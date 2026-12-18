# First synthetic order to Alderley: proposal and result

2 November 2026, updated 4 November. **SENT ONCE on 4 November 2026 and accepted by Alderley (HTTP 201). The permission consumed by that send is spent; this document authorises no further send.** Tool: `imulab-backend/test/lab/first-order/first-synthetic-order.mjs` (see `HANDOFF.md` beside it). Depends on the LAB-06 candidate (`LAB06_ORDERS_CANDIDATE_20261102.md`, QA accepted with conditions, commit `bb2b2a5`).

## In plain language

One order for a made-up person, sent once from the user's own computer to Alderley's development order address, to prove four things with the real vendor: the address, the key in the `x-api-key` header, the seven-field order layout from the integration pack, and the 201 or 409 answer they documented. Alderley has said test orders are isolated and never chargeable (vendor answers 2 and 3). No database is touched, no phone is involved, no results are expected back unless Alderley chooses to send a test result to a callback address we have not yet released.

The tool shows the exact order first and sends nothing. Only `--send --approved-by <name>` sends, once; it never retries; it writes a record file with the answer and no key.

## What is sent

| Field | Value | Source |
| --- | --- | --- |
| `sampleID` | the recorded identifier (see conditions), `<PREFIX>-<12 characters>` | chosen by IMULAB before the order |
| `testPanel` | the catalogue code of the chosen panel, ProEdge `AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1` by default | `src/lab/orderCatalog.mjs`, not yet confirmed by Alderley |
| `firstName`, `lastName` | `IMULAB`, `SYNTHETIC` | integration pack example |
| `Gender`, `DOB` | `F`, `01/01/1990` | integration pack example |
| `sampleTaken` | the recorded UTC instant | chosen before the order |

Headers: `content-type`, `accept`, `x-api-key`. Nothing else. The key value never appears on screen, in the record or in Git.

## Conditions before the user is asked for a yes

1. **Alderley's reply to the open points is in hand**: a replacement API key (the current one has been in a chat), confirmation that the sample prefix below and the chosen panel code are acceptable to their LIMS, and the shared-secret header name for callbacks agreed. The prepared note is below.
2. **Recorded choices, written here before the order**: prefix `IMUSYN`; sample identifier (generate one with the tool's rule and write it in this document); panel; collection instant.
3. **Environment on the user's machine only**: `ALDERLEY_ORDERS_URL` (the `/dev/orders/imulab` address from 9 October), `ALDERLEY_API_KEY` (the replacement key), `ALDERLEY_SAMPLE_PREFIX=IMUSYN`, set for one shell session and not written to any file in the repository.
4. **Dry run first**, output compared with the table above by the user and TL.
5. **Specific yes from the user** to this document's single send, naming who approved it; that name goes in `--approved-by`.

## Steps on the day

From `imulab-backend`, in the user's own Terminal:

```bash
node test/lab/first-order/first-synthetic-order.mjs --sample-id <recorded id> --panel ProEdge --sample-taken <recorded UTC instant>
```

Compare the printed payload with this document. Then, once:

```bash
node test/lab/first-order/first-synthetic-order.mjs --sample-id <recorded id> --panel ProEdge --sample-taken <recorded UTC instant> --send --approved-by "<name>"
```

Exit code 0 means the laboratory created the order. Exit 2 means it answered something else; the record file says what. Exit 1 means the tool refused before sending.

## What each answer means and what follows

| Answer | Meaning | Next |
| --- | --- | --- |
| 201 | Order created. | Record the sanitised answer in `STATUS.md`. Tell Alderley the identifier and ask whether a test result will follow. Do not send again. |
| 409 | The identifier already exists at the laboratory. We did not send it before, so another system did. | Do not resend. Ask Alderley. Choose a different prefix if the namespace is shared. |
| 400 or 422 | The layout or panel code was rejected. | Record the message. Correct the catalogue or layout with Alderley's guidance. A corrected order needs a new identifier and a fresh yes. |
| 401, 403, 404 | Our key or address is wrong. | Nothing was ordered. Fix the environment with Alderley. A retry needs a fresh yes. |
| No answer, 429, 5xx | Unknown whether the order arrived. | Do NOT retry. Ask Alderley whether the identifier exists before any second attempt. |

## Recorded choices and compared dry run, 4 November 2026

Condition 1 is met by Alderley's 3 November reply (`ALDERLEY_VENDOR_ANSWERS_20261103.md`): replacement key received privately by the user, sample identifier and order codes accepted, callback address confirmed. Condition 2, recorded here:

| Choice | Value |
| --- | --- |
| Prefix | `IMUSYN` |
| Sample identifier | `IMUSYN-7E2NLCFTFSE2` (minted with `mintSampleId`, 4 November) |
| Panel | `ProEdge`, code `AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1` |
| Collection instant | `2026-11-05T09:00:00Z` |
| Payload sha256 | `dafc297b6faa8bc3599c6e9cb8b2c5d138e36c596af9404705cf9056a1d35153` |

Condition 4, TL's dry run on 4 November with placeholder address and key (nothing sent, exit 0; the tool's 3 tests pass): the printed payload was `sampleID` as above, `testPanel` as above, `firstName` `IMULAB`, `lastName` `SYNTHETIC`, `Gender` `F`, `DOB` `01/01/1990`, `sampleTaken` as above; headers `content-type`, `accept`, `x-api-key`; the key value not printed. Every field matches the table in "What is sent". The user's own dry run with the real address must print the same payload and digest; only the address host line differs.

Still required before the send: condition 3 (the three values in the user's shell for one session, not in any file) and condition 5 (a written yes naming the approver). **Not approved and not sent as of this entry.**

## Result, 4 November 2026

The user approved the single send in chat ("Yes, send once", approver name "IMULAB Test") and ran the tool from their own Terminal with the three values set in that shell only. Earlier attempts in the same session were refused by the tool before sending (wrong directory, values not set, placeholder key); none reached the vendor. The send:

| Field | Value |
| --- | --- |
| Sent | 2026-11-04T14:40:32.949Z |
| Answered | 2026-11-04T14:40:35.349Z |
| Host | hppcb8osge.execute-api.eu-west-2.amazonaws.com |
| Answer | HTTP 201, outcome accepted, "Order created successfully.", vendor sample identifier `IMUSYN-7E2NLCFTFSE2` |
| Payload sha256 | `dafc297b6faa8bc3599c6e9cb8b2c5d138e36c596af9404705cf9056a1d35153`, identical to the compared dry run |
| Record | `evidence/first-order-record-IMUSYN-7E2NLCFTFSE2.json` (no key) |

Proven: the development address, the key in `x-api-key`, the seven-field order layout, and the documented 201 answer. Not sent again.

Credential note: during this session the replacement key was pasted into chat and typed into the user's Terminal at the user's direction. It must be replaced by Alderley before any further use, and the Terminal tab that holds it should be closed.

Next with Alderley: tell them the identifier and ask whether a test result will follow; the callback address is not yet released, so any test result they send has nowhere to land until the managed runtime is accepted.

## What this does not prove

The reviewed server's own ordering path (that needs the managed application runtime, which is not accepted), result delivery to our callback (no public callback address is released), the phone journey, charges in the live system, or the catalogue's clinical content.

## Prepared note to Alderley, not sent

> Thank you for the answers. Before our first synthetic order we plan to use the sample prefix `IMUSYN-` followed by twelve characters, for example `IMUSYN-ABCDEFGHJKLM`, and the panel code `AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1`. Please confirm both are acceptable to your LIMS. For callbacks we will verify a shared secret in a header named `x-lab-webhook-secret`, and we will share the secret privately once our receiving address is ready; please also confirm whether `62.64.230.90` remains your only sending address. Because our API key was pasted into a chat on our side, could you issue a replacement? Finally, could you tell us what acknowledgement you expect from our callback endpoint, your retry schedule, whether result times are UTC, and whether the example result JSONs are available?

No external message is authorised by this draft alone.
