import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { createRequestAdmission, createRequestHandler, handleClientError, readJsonBody, sendJson } from "../../../src/http.mjs";
import { classifyRequestAdmission } from "../../../src/router.mjs";

const origin = "https://synthetic.example.invalid";
const marker = "SYNTHETIC_SECRET_HEALTH_TOKEN";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

async function until(check) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (check()) return;
    await delay(10);
  }
  assert.ok(check(), "Synthetic work must settle within one second.");
}

async function serve(context, route = async (req, res) => sendJson(res, 200, { ok: true }), options = {}) {
  const state = { dispatches: 0, working: 0, sockets: new Set() };
  const admission = createRequestAdmission({ now: options.now ?? (() => 0) });
  const server = http.createServer(createRequestHandler(async (req, res) => {
    state.dispatches += 1;
    state.working += 1;
    try { await route(req, res); }
    finally { state.working -= 1; }
  }, [origin], { admission, classifyRequest: options.classifyRequest ?? classifyRequestAdmission }));
  server.on("clientError", handleClientError);
  server.on("connection", (socket) => {
    state.sockets.add(socket);
    socket.once("close", () => state.sockets.delete(socket));
  });
  context.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await until(() => state.sockets.size === 0 && state.working === 0);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return { port: server.address().port, state };
}

function startRequest(target, options = {}) {
  let client;
  const response = new Promise((resolve, reject) => {
    client = http.request({ hostname: "127.0.0.1", port: target.port, agent: false,
      path: options.path ?? "/work", method: options.method ?? "GET", headers: options.headers }, (incoming) => {
      let text = "";
      incoming.on("data", (chunk) => { text += chunk; });
      incoming.once("error", reject);
      incoming.once("end", () => resolve({ status: incoming.statusCode, headers: incoming.headers, text }));
    });
    client.on("error", reject);
    client.setTimeout(2000, () => client.destroy(new Error("Synthetic HTTP deadline.")));
    client.flushHeaders();
    if (options.body) client.write(options.body);
    if (options.end !== false) client.end();
  });
  response.catch(() => {});
  return { response, client };
}

function request(target, options) { return startRequest(target, options).response; }

function limited(response, retryAfter = 1) {
  assert.equal(response.status, 429);
  assert.equal(response.headers["retry-after"], String(retryAfter));
  assert.equal(response.headers["cache-control"], "no-store");
  const payload = JSON.parse(response.text);
  assert.deepEqual(payload, { error: {
    code: "RATE_LIMITED", message: "Request capacity is temporarily unavailable.",
    requestId: response.headers["x-request-id"], retryable: true,
  } });
  assert.match(payload.error.requestId, uuid);
  assert.equal(response.headers.vary, "Origin");
  assert.doesNotMatch(response.text, /SYNTHETIC|Bearer|stack|\/clients|\/auth/);
  assert.equal(response.headers["access-control-allow-credentials"], undefined);
}

const auth = { method: "POST", path: "/auth/login" };

test("HTTP denial precedes body reads, preserves CORS, and cannot be evaded by identities or equivalent paths", async (context) => {
  let reads = 0;
  let clock = 0;
  const logs = [];
  for (const method of ["error", "warn", "log"]) context.mock.method(console, method, (...values) => logs.push(values.join(" ")));
  const target = await serve(context, async (req, res) => {
    reads += 1;
    await readJsonBody(req, { maxBytes: 64, timeoutMs: 100 });
    sendJson(res, 200, { ok: true });
  }, { now: () => clock });
  for (let count = 0; count < 12; count += 1) assert.equal((await request(target, { ...auth, body: "{}" })).status, 200);
  const identifiers = new Set();
  for (const [index, route] of ["/auth/login", "/auth//login/", "/./auth/login", "/unused/../auth/login"].entries()) {
    const denied = await request(target, { ...auth, path: `${route}?client=${index}`, end: false, headers: {
      Origin: origin, "Content-Length": "999999999", "X-Forwarded-For": `127.0.0.${index + 1}`,
      Authorization: `Bearer ${marker}-${index}`, "X-User-ID": marker, "X-Request-ID": marker,
    } });
    limited(denied, 5);
    assert.equal(denied.headers["access-control-allow-origin"], origin);
    identifiers.add(denied.headers["x-request-id"]);
  }
  assert.equal(identifiers.size, 4);
  assert.equal(reads, 12);
  assert.equal(target.state.dispatches, 12);
  clock = 2500;
  limited(await request(target, auth), 3);
  clock = 5000;
  assert.equal((await request(target, { ...auth, body: "{}" })).status, 200);
  assert.deepEqual(logs, []);
});

test("origin denial and preflight precede admission and never spend or queue work", async (context) => {
  const target = await serve(context);
  for (let count = 0; count < 12; count += 1) assert.equal((await request(target, auth)).status, 200);
  for (let count = 0; count < 3; count += 1) {
    assert.equal((await request(target, { ...auth, headers: { Origin: "null" } })).status, 403);
    const preflight = await request(target, { method: "OPTIONS", path: "/auth/login", headers: {
      Origin: origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "Authorization",
    } });
    assert.equal(preflight.status, 204);
    assert.equal((await request(target, { method: "OPTIONS" })).status, 204);
  }
  assert.equal(target.state.dispatches, 12);
  for (let count = 0; count < 108; count += 1) assert.equal((await request(target)).status, 200);
  limited(await request(target));
  assert.equal((await request(target, { path: "/health" })).status, 200);
  assert.equal(target.state.dispatches, 121);
});

test("HTTP simultaneous work is globally bounded with separate bounded health capacity", async (context) => {
  const work = deferred();
  const health = deferred();
  context.after(() => { work.resolve(); health.resolve(); });
  const target = await serve(context, async (req, res) => {
    await (classifyRequestAdmission(req) === "health" ? health.promise : work.promise);
    sendJson(res, 200, {});
  });
  const pending = Array.from({ length: 8 }, () => startRequest(target));
  await until(() => target.state.working === 8);
  limited(await request(target));
  const probes = Array.from({ length: 2 }, () => startRequest(target, { path: "/health" }));
  await until(() => target.state.working === 10);
  limited(await request(target, { path: "/health" }));
  health.resolve();
  assert.equal((await Promise.all(probes.map((probe) => probe.response))).every((response) => response.status === 200), true);
  limited(await request(target));
  assert.equal((await request(target, { path: "/health" })).status, 200);
  assert.equal(target.state.dispatches, 11);
  work.resolve();
  assert.equal((await Promise.all(pending.map((probe) => probe.response))).every((response) => response.status === 200), true);
  assert.equal((await request(target)).status, 200);
  assert.equal(target.state.dispatches, 12);
});

test("disconnect never frees a slot while the admitted route promise is outstanding", async (context) => {
  const gates = [deferred(), deferred()];
  context.after(() => gates.forEach((gate) => gate.resolve()));
  let jobs = 0;
  const responses = [];
  const target = await serve(context, async (req, res) => {
    responses.push(res);
    await gates[jobs++]?.promise;
    sendJson(res, 200, {});
  });
  const first = startRequest(target, auth);
  const second = startRequest(target, auth);
  await until(() => target.state.working === 2);
  first.client.destroy();
  await until(() => responses[0].destroyed);
  limited(await request(target, auth));
  assert.equal(target.state.dispatches, 2);
  gates[0].resolve();
  await until(() => target.state.working === 1);
  assert.equal((await request(target, auth)).status, 200);
  gates[1].resolve();
  assert.equal((await second.response).status, 200);
  for (const res of responses) {
    assert.equal(res.listeners("finish").some((listener) => listener.name === "onResponseSettled"), false);
    assert.equal(res.listeners("close").some((listener) => listener.name === "onResponseSettled"), false);
  }
});

test("an early completed response cannot release still-running route work", async (context) => {
  const gates = [deferred(), deferred()];
  context.after(() => gates.forEach((gate) => gate.resolve()));
  let jobs = 0;
  const target = await serve(context, async (req, res) => {
    sendJson(res, 200, {});
    await gates[jobs++]?.promise;
  });
  assert.equal((await request(target, auth)).status, 200);
  assert.equal((await request(target, auth)).status, 200);
  assert.equal(target.state.working, 2);
  limited(await request(target, auth));
  gates[0].resolve();
  await until(() => target.state.working === 1);
  assert.equal((await request(target, auth)).status, 200);
  gates[1].resolve();
});

test("settled route work cannot release an unfinished response", async (context) => {
  const responses = [];
  const target = await serve(context, async (req, res) => {
    responses.push(res);
    if (responses.length > 2) sendJson(res, 200, {});
  });
  const first = startRequest(target, auth);
  const second = startRequest(target, auth);
  await until(() => responses.length === 2 && target.state.working === 0);
  limited(await request(target, auth));
  sendJson(responses[0], 200, {});
  assert.equal((await first.response).status, 200);
  assert.equal((await request(target, auth)).status, 200);
  second.client.destroy();
  await until(() => responses[1].destroyed);
  assert.equal((await request(target, auth)).status, 200);
});

test("throws, malformed bodies, stall and aborted reads release slots only after true completion", async (context) => {
  const target = await serve(context, async (req, res) => {
    if (req.url.includes("throw")) throw new Error(marker);
    await readJsonBody(req, { maxBytes: 64, timeoutMs: 60 });
    sendJson(res, 200, {});
  });
  for (let count = 0; count < 4; count += 1) {
    const response = await request(target, { ...auth, body: `{${marker}` });
    assert.equal(response.status, 400);
    assert.doesNotMatch(response.text, /SYNTHETIC/);
  }
  for (let count = 0; count < 4; count += 1) {
    const response = await request(target, { ...auth, path: "/auth/login?throw=1" });
    assert.equal(response.status, 500);
    assert.doesNotMatch(response.text, /SYNTHETIC/);
  }
  const aborted = startRequest(target, { ...auth, end: false, body: "{" });
  await until(() => target.state.working === 1);
  aborted.client.destroy();
  await until(() => target.state.working === 0);
  assert.equal((await request(target, { ...auth, end: false })).status, 400);
  assert.equal((await request(target, { ...auth, body: "{}" })).status, 200);
  assert.equal((await request(target, { ...auth, body: "{}" })).status, 200);
  limited(await request(target, auth), 5);
  assert.equal(target.state.dispatches, 12);
});

test("invalid internal classifier or clock fails closed without dispatch", async (context) => {
  const unknown = await serve(context, undefined, { classifyRequest: () => marker });
  limited(await request(unknown));
  assert.equal(unknown.state.dispatches, 0);
  const clock = await serve(context, undefined, { now: () => NaN });
  limited(await request(clock));
  assert.equal(clock.state.dispatches, 0);
});

test("actual entrypoint shares one fixed controller across connections and uses TL classification", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-admission-"));
  const probe = fileURLToPath(new URL("./server-probe.mjs", import.meta.url));
  const child = fork(probe, [], { cwd: directory, silent: true, env: {
    IMULAB_RUNTIME_MODE: "demo", NODE_ENV: "test", HOST: "127.0.0.1", PORT: "4000",
    IMULAB_ALLOWED_ORIGINS: JSON.stringify([origin]), IMULAB_LAB_DB_PATH: path.join(directory, "store.json"),
  } });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  const closed = once(child, "close");
  context.after(async () => {
    const timer = setTimeout(() => child.kill("SIGKILL"), 2000);
    child.kill("SIGTERM");
    try { await closed; }
    finally { clearTimeout(timer); fs.rmSync(directory, { recursive: true, force: true }); }
  });
  const [target] = await once(child, "message", { signal: AbortSignal.timeout(5000) });
  const initial = fs.readFileSync(path.join(directory, "store.json"));
  for (let count = 0; count < 12; count += 1) {
    assert.equal((await request(target, { ...auth, path: `/auth//login/?client=${count}`, body: "{" })).status, 400);
  }
  const denied = await request(target, { ...auth, headers: { Origin: origin, Authorization: marker } });
  assert.equal(denied.status, 429);
  assert.ok(Number(denied.headers["retry-after"]) >= 1);
  assert.equal(denied.headers["access-control-allow-origin"], origin);
  for (let count = 0; count < 24; count += 1) {
    assert.equal((await request(target, { method: "POST", path: `/unused/../clients/client-${count}/ai//qa/?fresh=${count}`, body: "{" })).status, 400);
  }
  assert.equal((await request(target, { method: "POST", path: "/clients/new/ai/summary", body: "{}" })).status, 429);
  assert.equal((await request(target, { path: "/health" })).status, 200);
  assert.equal((await request(target, { path: "/unknown" })).status, 404);
  assert.deepEqual(fs.readFileSync(path.join(directory, "store.json")), initial);
  assert.doesNotMatch(output, /SYNTHETIC_SECRET_HEALTH_TOKEN|SDK_FORBIDDEN/);
});
