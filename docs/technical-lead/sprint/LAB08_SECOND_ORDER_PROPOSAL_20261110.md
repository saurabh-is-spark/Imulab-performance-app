# Second synthetic order to Alderley, Performance Baseline panel: proposal and result

10 November 2026. **SENT ONCE on 10 November 2026 and accepted by Alderley (HTTP 201). The permission consumed by that send is spent; this document authorises no further send.** Tool: `imulab-backend/test/lab/first-order/first-synthetic-order.mjs`, unchanged since the first order. Panel: `PerformanceBaseline` (LAB-08, QA accepted at local scope, `docs/release/LAB08_CODES_PANEL_QA_REVIEW_20261110.md`).

## In plain language

One more order for the same made-up person, sent once from the user's own computer to Alderley's development order address, this time with the full Performance Baseline panel: 65 codes including the three confirmed on 10 November (APOB, ZN, CU). It proves that Alderley's system accepts the long panel string and all 65 codes together. As before: no database, no phone, nothing chargeable (vendor answer 3), no results unless we later ask for them.

## What is sent

| Field | Value |
| --- | --- |
| `sampleID` | `IMUSYN-CZ2S9LARXB4L` (minted 10 November) |
| `testPanel` | the catalogue's PerformanceBaseline string, 65 codes, 288 characters: `RBC+HB+HCT+MCV+MCH+MCHC+RDW+PLT+MPV+WCC+NEUT+LYMPH+MONO+EOS+BASO+IRON+FERR+TSAT+UIBC+TIBC+TRF+TEST+FTEST+FAI+SHBG+OEST+PROG+FSH+LH+PRL+DHEAS+CORT+TSH+FT3+FT4+VITD+AB12+FOL+MG+ZN+CU+HBA1+GLU+CHOL+HDL+LDL+NHDL+CHHD+TRIG+APOB+ALT+AST+ALP+GGT+BILI+TP+ALB+GLOB+UREA+CREA+EGFR+URIC+HSCRP+CK+LDH` |
| `firstName`, `lastName` | `IMULAB`, `SYNTHETIC` |
| `Gender`, `DOB` | `F`, `01/01/1990` |
| `sampleTaken` | `2026-11-12T09:00:00Z` |
| Payload sha256 | `a79b985e2abcf562562db6b805072edb0e3df10fd408e309c96a73b8867aba6d` |

TL's placeholder dry run on 10 November (placeholder address and key, nothing sent, exit 0) printed exactly these values. The user's dry run with the real address must print the same digest.

**User decision, 10 November:** first "Wait for Ellis", then reversed minutes later ("actually send it", in chat), which is the specific yes for one send with approver label "IMULAB Test". The tube answer is no longer a gate for this order.

## Conditions before the send

1. Alderley's answer on the tube for ZN and CU (asked 10 November). The order itself does not depend on the tube, but the answer may change whether the codes stay in the panel for real collection, so the user may prefer to wait for it.
2. The rotated key (10 November) in the user's shell only, with the address and prefix, for one session. Never pasted into chat again.
3. The user's own dry run compared with the table above.
4. A specific written yes from the user naming the approver.

## Steps on the day

From `imulab-backend` in the user's Terminal, after the three exports:

```bash
node test/lab/first-order/first-synthetic-order.mjs --sample-id IMUSYN-CZ2S9LARXB4L --panel PerformanceBaseline --sample-taken 2026-11-12T09:00:00Z
```

Then, once, after the yes:

```bash
node test/lab/first-order/first-synthetic-order.mjs --sample-id IMUSYN-CZ2S9LARXB4L --panel PerformanceBaseline --sample-taken 2026-11-12T09:00:00Z --send --approved-by "<name>"
```

Answers mean the same as in `LAB06_FIRST_ORDER_PROPOSAL_20261102.md`. A 400 or 422 here most likely means a code Alderley's LIMS does not accept in this panel or a length problem; record the message and ask Ellis which code, then a corrected order needs a new identifier and a fresh yes.

## Result, 10 November 2026

The user ran the dry run (digest identical to the table) and then the single send from their own Terminal with the rotated key set in that shell only.

| Field | Value |
| --- | --- |
| Sent | 2026-11-10T18:30:51.973Z |
| Answered | 2026-11-10T18:30:54.503Z |
| Answer | HTTP 201, outcome accepted, "Order created successfully.", vendor sample identifier `IMUSYN-CZ2S9LARXB4L` |
| Approver | IMULAB Test |
| Record | `evidence/first-order-record-IMUSYN-CZ2S9LARXB4L.json` (no key) |

Proven: Alderley's development system accepts the 65-code, 288-character Performance Baseline panel string including APOB, ZN and CU, in one order. Not sent again.

## What this does not prove

Result delivery, the reviewed server's own ordering path, the phone, pricing, or the clinical content of the panel.
