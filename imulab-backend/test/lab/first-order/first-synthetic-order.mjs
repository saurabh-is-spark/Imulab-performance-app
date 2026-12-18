#!/usr/bin/env node
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { readLabOrderConfig, orderPayload, createOrderSender, SAMPLE_ID } from "../../../src/lab/orderTransport.mjs";
import { catalogEntry, ORDERABLE_PANELS } from "../../../src/lab/orderCatalog.mjs";

/**
 * The bounded first synthetic order to Alderley (LAB-06 release step, 9 October handoff).
 *
 * Dry run by default: prints exactly what would be sent (payload, address host, header names) and sends
 * nothing. With --send and --approved-by it posts the order ONCE, never retries, and writes a sanitised
 * record: status, outcome, the vendor's message, times and the payload digest. The API key is read from the
 * environment, used in the x-api-key header and appears nowhere else. The patient is the integration pack's
 * synthetic person; no real person is represented. No database is touched.
 */
export const SYNTHETIC_PATIENT = Object.freeze({ firstName: "IMULAB", lastName: "SYNTHETIC", sex: "F", dateOfBirth: "1990-01-01" });

export function plan({ env, sampleId, panel, sampleTakenAt }) {
  const config = readLabOrderConfig(env);
  if (!config.alderley) throw new Error("Ordering is not configured: ALDERLEY_ORDERS_URL, ALDERLEY_API_KEY and ALDERLEY_SAMPLE_PREFIX are all required.");
  if (!SAMPLE_ID.test(sampleId ?? "") || !sampleId.startsWith(`${config.alderley.samplePrefix}-`)) {
    throw new Error(`--sample-id must be <${config.alderley.samplePrefix}>-<12 characters from ABCDEFGHJKLMNPQRSTUVWXYZ23456789>, recorded before the order.`);
  }
  const entry = catalogEntry(panel);
  if (!entry) throw new Error(`--panel must be one of ${ORDERABLE_PANELS.join(", ")}.`);
  const payload = orderPayload({ externalSampleId: sampleId, testPanelCode: entry.testPanelCode, patient: SYNTHETIC_PATIENT, sampleTakenAt });
  return { config, payload, host: new URL(config.alderley.ordersUrl).host, headerNames: ["content-type", "accept", "x-api-key"] };
}

export async function run(argv, { env = process.env, fetchImpl = globalThis.fetch, now = () => new Date(), write = writeFileSync, log = console.log } = {}) {
  const { values } = parseArgs({ args: argv, options: {
    "sample-id": { type: "string" }, panel: { type: "string" }, "sample-taken": { type: "string" },
    send: { type: "boolean", default: false }, "approved-by": { type: "string" }, record: { type: "string" },
  } });
  const prepared = plan({ env, sampleId: values["sample-id"], panel: values.panel, sampleTakenAt: values["sample-taken"] });
  const digest = createHash("sha256").update(JSON.stringify(prepared.payload)).digest("hex");
  log(`Alderley first synthetic order (${values.send ? "SEND" : "DRY RUN"})`);
  log(`address host: ${prepared.host}`);
  log(`headers: ${prepared.headerNames.join(", ")} (the key value is never printed)`);
  log(`payload: ${JSON.stringify(prepared.payload, null, 2)}`);
  log(`payload sha256: ${digest}`);
  if (!values.send) { log("Nothing was sent. Add --send --approved-by <name> to send this order once."); return { sent: false, digest }; }
  if (!values["approved-by"]?.trim()) throw new Error("--send requires --approved-by <name of the person who approved this one order>.");
  const sender = createOrderSender({ config: prepared.config, fetchImpl, timeoutMs: 15000 });
  const sentAt = now().toISOString();
  const answer = await sender.send("alderley", prepared.payload);
  const record = { kind: "alderley_first_synthetic_order", sampleId: prepared.payload.sampleID, panel: values.panel, testPanel: prepared.payload.testPanel,
    sampleTaken: prepared.payload.sampleTaken, host: prepared.host, payloadSha256: digest, sentAt, answeredAt: now().toISOString(),
    httpStatus: answer.status, outcome: answer.outcome, vendorMessage: answer.message, vendorSampleId: answer.vendorSampleId ?? null, approvedBy: values["approved-by"].trim() };
  const path = values.record ?? `first-order-record-${prepared.payload.sampleID}.json`;
  write(path, `${JSON.stringify(record, null, 2)}\n`);
  log(`answer: HTTP ${answer.status ?? "none"}, outcome ${answer.outcome}${answer.message ? `, "${answer.message}"` : ""}`);
  log(`record written: ${path}`);
  log(answer.outcome === "accepted" ? "The laboratory created the order. Do not send again."
    : answer.outcome === "duplicate" ? "The laboratory already holds this sample identifier. Do not send again; reconcile with Alderley."
    : answer.outcome === "rejected" ? "The laboratory rejected the order. Do not resend the same identifier until the cause is understood."
    : "No answer could be classified. Do NOT retry automatically: ask Alderley whether the order arrived before any second attempt.");
  return { sent: true, digest, record };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  run(process.argv.slice(2)).then(result => process.exit(result.sent && result.record.outcome !== "accepted" ? 2 : 0),
    error => { console.error(error.message); process.exit(1); });
}
