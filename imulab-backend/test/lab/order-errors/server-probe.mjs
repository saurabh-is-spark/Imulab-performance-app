import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";
import dgram from "node:dgram";
import { registerHooks, syncBuiltinESMExports } from "node:module";
import { thrownValue } from "./failures.mjs";

const boundary = process.env.TEST_FAILURE_BOUNDARY;
const kind = process.env.TEST_FAILURE_KIND;
let inspectionCount = 0;
let blockedTransports = 0;
const providerCalls = [];
const prohibitTransport = () => {
  blockedTransports += 1;
  throw new Error("External transports are prohibited in LAB order error tests.");
};
globalThis.fetch = prohibitTransport;
globalThis.WebSocket = prohibitTransport;
http.request = http.get = https.request = https.get = prohibitTransport;
net.connect = net.createConnection = net.Socket.prototype.connect = prohibitTransport;
tls.connect = dgram.createSocket = prohibitTransport;
syncBuiltinESMExports();

const db = await import("../../../src/lab/db.mjs");
const upsert = await import("../../../src/lab/upsert.mjs");
const { alderleyAdapter } = await import("../../../src/lab/adapters/alderley.mjs");
db.resetStoreForTests({ users: [
  { id: "synthetic-client", role: "client", name: "Synthetic Patient", email: "patient@example.invalid", sex: "F", dateOfBirth: "2000-01-01" },
  { id: "synthetic-unrelated", role: "client", name: "Unrelated Fixture", email: "unrelated@example.invalid" },
], consents: [{ id: "synthetic-consent", clientId: "synthetic-unrelated", partnerId: "synthetic-partner" }] });
const orderInput = {
  labId: "alderley", externalSampleId: "SYNTHETIC-UNRELATED", clientId: "synthetic-unrelated",
  panelName: "Unrelated panel", testPanelCode: "SYNTHETIC-PANEL",
  sampleTakenAt: "2026-01-01T09:00:00Z",
  patient: { firstName: "Unrelated", lastName: "Fixture", dateOfBirth: "2000-01-01" },
  labResponse: { accepted: "synthetic-existing" }, httpStatus: 201,
};
upsert.createCanonicalOrder(orderInput);
upsert.upsertCanonicalResults({ ...orderInput, markers: [{
  markerKey: "hdl", name: "Synthetic HDL", valueRaw: "HAEM", valueNumeric: null,
  unit: "mmol/L", status: "unknown", referenceRange: { text: "Synthetic range" },
}] });

let duplicateProbe = null;
if (boundary === "duplicate-order" || boundary === "duplicate-sample") {
  upsert.createCanonicalOrder({ ...orderInput, externalSampleId: "SYNTHETIC-TARGET" });
  db.mutateStore((store) => {
    const table = boundary === "duplicate-order" ? "samples" : "orders";
    store[table] = store[table].filter((row) => row.externalSampleId !== "SYNTHETIC-TARGET");
  });
  const bytes = fs.readFileSync(process.env.IMULAB_LAB_DB_PATH);
  try {
    upsert.createCanonicalOrder({ ...orderInput, externalSampleId: "SYNTHETIC-TARGET" });
    assert.fail("Existing order/sample must reject duplicate creation.");
  } catch (error) {
    duplicateProbe = {
      typed: typeof upsert.LabOrderConflictError === "function" && error instanceof upsert.LabOrderConflictError,
      message: error.message,
      unchanged: bytes.equals(fs.readFileSync(process.env.IMULAB_LAB_DB_PATH)),
    };
  }
}

alderleyAdapter.postOrder = async (payload) => {
  providerCalls.push(payload);
  if (boundary === "provider") throw thrownValue(kind, () => { inspectionCount += 1; });
  return { skipped: false, status: 201, body: { accepted: "synthetic-only" } };
};

const handlerUrl = new URL("../../../src/handlers/labOrderHandlers.mjs", import.meta.url).href;
const upsertUrl = new URL("../../../src/lab/upsert.mjs", import.meta.url).href;
const injectedUrl = "lab-order-test:persistence-boundary";
globalThis.labOrderPersistenceCalls = 0;
if (boundary === "persistence") {
  globalThis.labOrderPersistenceFailure = thrownValue(kind, () => { inspectionCount += 1; });
}
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@anthropic-ai/sdk") throw new Error("External SDK imports are prohibited.");
    if (boundary === "persistence" && context.parentURL === handlerUrl && specifier === "../lab/upsert.mjs") {
      return { url: injectedUrl, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url !== injectedUrl) return nextLoad(url, context);
    return { format: "module", shortCircuit: true, source: `
      export * from ${JSON.stringify(upsertUrl)};
      export function createCanonicalOrder() {
        globalThis.labOrderPersistenceCalls += 1;
        throw globalThis.labOrderPersistenceFailure;
      }
    ` };
  },
});

process.on("message", (message) => {
  if (message.type !== "snapshot") return;
  process.send({
    type: "snapshot", store: db.reloadStore(), providerCalls, duplicateProbe,
    inspectionCount, blockedTransports, persistenceCalls: globalThis.labOrderPersistenceCalls,
  });
});
const createServer = http.createServer;
http.createServer = (...args) => {
  const server = createServer(...args);
  const listen = server.listen;
  server.listen = (port, host, ready) => listen.call(server, 0, "127.0.0.1", () => {
    ready();
    process.send({ type: "ready", port: server.address().port });
  });
  return server;
};
await import("../../../src/server.mjs");
