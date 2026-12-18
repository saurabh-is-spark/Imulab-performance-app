# First synthetic order tool

2 November 2026. Held package for the bounded first order to Alderley; the proposal and conditions are in `docs/technical-lead/sprint/LAB06_FIRST_ORDER_PROPOSAL_20261102.md`. Running this tool against the vendor requires that document's specific approval.

- `first-synthetic-order.mjs`: dry run by default, prints the payload, the address host and the header names, sends nothing. `--send --approved-by <name>` posts once with the key in `x-api-key`, never retries, and writes a record file (`--record <path>`, default `first-order-record-<sampleId>.json`) holding status, outcome, vendor message, times, payload digest and approver, never the key. Exit 0 created, 2 any other vendor answer, 1 refused before sending.
- It reuses the reviewed `src/lab/orderTransport.mjs` (configuration, payload, answer classification) and `src/lab/orderCatalog.mjs`; no logic is duplicated.
- The patient is the integration pack's synthetic person (`IMULAB SYNTHETIC`, F, 01/01/1990). No real person is represented. No database is used.
- Configuration comes only from `ALDERLEY_ORDERS_URL`, `ALDERLEY_API_KEY` and `ALDERLEY_SAMPLE_PREFIX` in the environment of the shell that runs it; nothing is read from or written to repository files.
- `first-order.test.mjs`: 3 tests with a substitute transport; no network. Run `node --test test/lab/first-order/first-order.test.mjs` from `imulab-backend`.
