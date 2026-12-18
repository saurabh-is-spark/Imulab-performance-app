import assert from "node:assert/strict";
import test from "node:test";
import { run, plan, SYNTHETIC_PATIENT } from "./first-synthetic-order.mjs";

const KEY = "synthetic-order-key-0123456789abcdef";
const env = { ALDERLEY_ORDERS_URL: "https://orders.synthetic.invalid/dev/orders/imulab", ALDERLEY_API_KEY: KEY, ALDERLEY_SAMPLE_PREFIX: "IMUSYN" };
const args = ["--sample-id", "IMUSYN-FIRSTORDER22", "--panel", "ProEdge", "--sample-taken", "2026-11-10T09:00:00Z"];

function harness(responder) {
  const calls = []; const lines = []; const files = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return responder(); };
  const options = { env, fetchImpl, now: () => new Date("2026-11-10T09:00:00Z"), write: (path, text) => files.push({ path, text }), log: line => lines.push(String(line)) };
  return { calls, lines, files, options };
}

test("first synthetic order: a dry run shows exactly what would be sent and sends nothing", async () => {
  const { calls, lines, files, options } = harness(() => { throw new Error("must not be called"); });
  const result = await run(args, options);
  assert.equal(result.sent, false); assert.equal(calls.length, 0); assert.equal(files.length, 0);
  const text = lines.join("\n");
  assert.match(text, /DRY RUN/); assert.match(text, /orders\.synthetic\.invalid/); assert.match(text, /x-api-key/);
  assert.equal(text.includes(KEY), false, "the key value is never printed");
  assert.deepEqual(plan({ env, sampleId: "IMUSYN-FIRSTORDER22", panel: "ProEdge", sampleTakenAt: "2026-11-10T09:00:00Z" }).payload,
    { sampleID: "IMUSYN-FIRSTORDER22", testPanel: "AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1", firstName: "IMULAB", lastName: "SYNTHETIC", Gender: "F", DOB: "01/01/1990", sampleTaken: "2026-11-10T09:00:00Z" });
  assert.deepEqual(SYNTHETIC_PATIENT, { firstName: "IMULAB", lastName: "SYNTHETIC", sex: "F", dateOfBirth: "1990-01-01" });
});

test("first synthetic order: refuses without configuration, a wrong identifier, an unknown panel or an approver", async () => {
  const { options } = harness(() => { throw new Error("must not be called"); });
  await assert.rejects(run(args, { ...options, env: {} }), /not configured/);
  await assert.rejects(run(["--sample-id", "IMU000000001", "--panel", "ProEdge", "--sample-taken", "2026-11-10T09:00:00Z"], options), /sample-id/);
  await assert.rejects(run(["--sample-id", "OTHER-FIRSTORDER22", "--panel", "ProEdge", "--sample-taken", "2026-11-10T09:00:00Z"], options), /sample-id/);
  await assert.rejects(run([...args.slice(0, 2), "--panel", "Everything", "--sample-taken", "2026-11-10T09:00:00Z"], options), /panel/);
  await assert.rejects(run([...args.slice(0, 4), "--sample-taken", "2026-11-10T09:00:00"], options), /UTC/);
  await assert.rejects(run([...args, "--send"], options), /approved-by/);
});

test("first synthetic order: --send posts once with the key in x-api-key only, writes a sanitised record and never retries", async () => {
  const accepted = harness(() => new Response(JSON.stringify({ status: 201, message: "Order created succesfully", sampleID: "IMUSYN-FIRSTORDER22" }), { status: 201 }));
  const result = await run([...args, "--send", "--approved-by", "Synthetic Approver", "--record", "record.json"], accepted.options);
  assert.equal(accepted.calls.length, 1);
  assert.equal(accepted.calls[0].init.headers["x-api-key"], KEY);
  assert.deepEqual(Object.keys(accepted.calls[0].init.headers).sort(), ["accept", "content-type", "x-api-key"]);
  assert.equal(result.record.outcome, "accepted"); assert.equal(result.record.httpStatus, 201); assert.equal(result.record.approvedBy, "Synthetic Approver");
  assert.equal(accepted.files.length, 1); assert.equal(accepted.files[0].path, "record.json");
  assert.equal(accepted.files[0].text.includes(KEY), false); assert.equal(accepted.lines.join("\n").includes(KEY), false);
  assert.match(accepted.lines.join("\n"), /Do not send again/);
  const down = harness(() => { throw new Error("synthetic outage"); });
  const failed = await run([...args, "--send", "--approved-by", "Synthetic Approver", "--record", "record.json"], down.options);
  assert.equal(down.calls.length, 1, "no retry");
  assert.equal(failed.record.outcome, "retry"); assert.equal(failed.record.httpStatus, null);
  assert.match(down.lines.join("\n"), /Do NOT retry automatically/);
});
