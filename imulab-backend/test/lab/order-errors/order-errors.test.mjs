import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { sentinel } from "./failures.mjs";

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const body = {
  labId: "alderley", externalSampleId: "SYNTHETIC-TARGET", name: "Synthetic panel",
  testPanelCode: "SYNTHETIC-PANEL", sampleTaken: "2026-01-02T09:00:00Z",
};

async function serve(context, boundary = "success", kind = "") {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-order-errors-"));
  const child = fork(fileURLToPath(new URL("./server-probe.mjs", import.meta.url)), [], {
    cwd: directory, silent: true, execArgv: [], env: {
      NODE_ENV: "test", IMULAB_RUNTIME_MODE: "demo", HOST: "127.0.0.1", PORT: "4000",
      IMULAB_ALLOWED_ORIGINS: "[]", IMULAB_LAB_DB_PATH: path.join(directory, "store.json"),
      TEST_FAILURE_BOUNDARY: boundary, TEST_FAILURE_KIND: kind,
    },
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  const closed = once(child, "close");
  context.after(async () => {
    const timer = setTimeout(() => child.kill("SIGKILL"), 2000);
    child.kill("SIGTERM");
    try {
      await closed;
      assert.equal(output.includes(sentinel), false, "Ordinary process logs must not contain the failure sentinel.");
    } finally {
      clearTimeout(timer);
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
  const [target] = await once(child, "message", { signal: AbortSignal.timeout(5000) });
  assert.equal(target.type, "ready");
  return {
    port: target.port,
    async snapshot() {
      const response = once(child, "message", { signal: AbortSignal.timeout(5000) });
      child.send({ type: "snapshot" });
      const [snapshot] = await response;
      assert.equal(snapshot.type, "snapshot");
      return snapshot;
    },
  };
}

function request(target, options = {}) {
  return new Promise((resolve, reject) => {
    const client = http.request({
      hostname: "127.0.0.1", port: target.port, agent: false,
      path: options.path ?? "/clients/synthetic-client/panels", method: options.method ?? "POST",
      headers: { "Content-Type": "application/json", "X-Request-ID": sentinel },
    }, (response) => {
      let text = "";
      response.on("data", (chunk) => { text += chunk; });
      response.once("error", reject);
      response.once("end", () => resolve({ status: response.statusCode, headers: response.headers, text }));
    });
    client.on("error", reject);
    client.setTimeout(2000, () => client.destroy(new Error("Synthetic HTTP deadline.")));
    client.end(options.method === "GET" ? undefined : JSON.stringify(body));
  });
}

function preserved(before, after) {
  for (const [table, rows] of Object.entries(before.store)) {
    for (const row of rows) {
      assert.deepEqual(after.store[table].find((candidate) => candidate.id === row.id), row, `${table} existing record unchanged`);
    }
  }
  assert.equal(JSON.stringify(after).includes(sentinel), false, "No persisted or captured failure details.");
  assert.equal(after.inspectionCount, 0, "Thrown message/stack/cause/serialization getters must not run.");
  assert.equal(after.blockedTransports, 0, "No external transport may be attempted.");
  assert.deepEqual(after.providerCalls, [{
    sampleID: body.externalSampleId, testPanel: body.testPanelCode,
    firstName: "Synthetic", lastName: "Patient", Gender: "F", DOB: "01/01/2000", sampleTaken: body.sampleTaken,
  }]);
}

function panelCreated(response, snapshot) {
  assert.equal(response.status, 201);
  assert.match(response.headers["x-request-id"], uuid);
  assert.equal(response.text.includes(sentinel), false);
  const sample = snapshot.store.samples.find((row) => row.externalSampleId === body.externalSampleId);
  assert.ok(sample);
  assert.deepEqual(JSON.parse(response.text), {
    id: sample.id, clientId: "synthetic-client", name: body.name,
    price: 0, date: "2026-01-02", markers: [],
  });
  const order = snapshot.store.orders.find((row) => row.externalSampleId === body.externalSampleId);
  assert.ok(order);
  assert.equal(order.clientId, "synthetic-client");
  assert.equal(order.testPanelCode, body.testPanelCode);
  assert.deepEqual(order.outboundPayload, snapshot.providerCalls[0]);
  assert.equal(sample.orderId, order.id);
  assert.equal(snapshot.persistenceCalls, 0);
  return order;
}

function safeError(response, status, code, message) {
  assert.equal(response.status, status);
  assert.match(response.headers["x-request-id"], uuid);
  assert.equal(response.text.includes(sentinel), false);
  assert.deepEqual(JSON.parse(response.text), { error: {
    code, message, requestId: response.headers["x-request-id"], retryable: false,
  } });
}

test("actual server positive control preserves accepted order and panel fields", async (context) => {
  const target = await serve(context);
  const before = await target.snapshot();
  const response = await request(target);
  const after = await target.snapshot();
  preserved(before, after);
  const order = panelCreated(response, after);
  assert.equal(order.httpStatus, 201);
  assert.deepEqual(order.labResponse, { accepted: "synthetic-only" });
});

for (const kind of ["error", "string", "object", "cause", "opaque"]) {
  test(`actual server provider ${kind} is redacted without changing prototype local 201`, async (context) => {
    const target = await serve(context, "provider", kind);
    const before = await target.snapshot();
    const response = await request(target);
    const after = await target.snapshot();
    preserved(before, after);
    const order = panelCreated(response, after);
    assert.equal(order.httpStatus, 0);
    assert.deepEqual(order.labResponse, { error: "Lab order submission failed." });
  });
}

for (const boundary of ["duplicate-order", "duplicate-sample"]) {
  test(`real ${boundary} branch alone produces typed conflict and safe HTTP 409`, async (context) => {
    const target = await serve(context, boundary);
    const before = await target.snapshot();
    assert.deepEqual(before.duplicateProbe, {
      typed: true, message: "externalSampleId already exists for this lab.", unchanged: true,
    });
    const response = await request(target);
    safeError(response, 409, "IDEMPOTENCY_CONFLICT", "Lab order already exists.");
    const after = await target.snapshot();
    preserved(before, after);
    for (const table of Object.keys(before.store).filter((table) => table !== "rawPayloads")) {
      assert.deepEqual(after.store[table], before.store[table]);
    }
    assert.equal(after.store.rawPayloads.length, before.store.rawPayloads.length + 1);
    assert.equal(after.persistenceCalls, 0);
  });
}

for (const kind of ["error", "string", "object", "cause", "opaque", "duplicate-message", "spoofed-marker"]) {
  test(`actual server unknown persistence ${kind} uses safe 500, never conflict`, async (context) => {
    const target = await serve(context, "persistence", kind);
    const before = await target.snapshot();
    const response = await request(target);
    safeError(response, 500, "INTERNAL_ERROR", "Request failed.");
    const after = await target.snapshot();
    preserved(before, after);
    assert.equal(after.persistenceCalls, 1);
    for (const table of Object.keys(before.store).filter((table) => table !== "rawPayloads")) {
      assert.deepEqual(after.store[table], before.store[table]);
    }
    assert.equal(after.store.rawPayloads.length, before.store.rawPayloads.length + 1);
    const healthy = await request(target, { path: "/health", method: "GET" });
    assert.equal(healthy.status, 200);
    assert.match(healthy.headers["x-request-id"], uuid);
    assert.notEqual(healthy.headers["x-request-id"], response.headers["x-request-id"]);
  });
}
