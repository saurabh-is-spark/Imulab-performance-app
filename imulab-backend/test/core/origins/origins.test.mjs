import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fork, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { ConfigurationError, readAllowedOrigins, validateEnvironment } from "../../../src/env.mjs";
import {
  RequestBodyError, createRequestHandler, handleClientError, readJsonBody,
  sendCorsNoContent, sendError, sendJson, sendRequestError,
} from "../../../src/http.mjs";

const firstOrigin = "https://one.example.invalid";
const secondOrigin = "https://two.example.invalid:8443";
const marker = "SYNTHETIC_SECRET_ORIGIN";
const configMessage = "IMULAB_ALLOWED_ORIGINS must be a bounded list of exact permitted origins.";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const methods = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const headers = "Content-Type, Authorization, X-Lab-Webhook-Secret";

function environment(raw) {
  return { IMULAB_RUNTIME_MODE: "demo", IMULAB_ALLOWED_ORIGINS: raw };
}

function configFailure(raw) {
  assert.throws(() => validateEnvironment(environment(raw)), { name: "Error", message: configMessage });
  assert.throws(() => readAllowedOrigins(environment(raw)), ConfigurationError);
}

test("unset and explicit empty origin configuration fail closed without changing startup shape", () => {
  for (const raw of [undefined, "[]"]) {
    const origins = readAllowedOrigins(environment(raw));
    assert.deepEqual(origins, []);
    assert.equal(Object.isFrozen(origins), true);
    assert.deepEqual(validateEnvironment(environment(raw)), { mode: "demo", host: "127.0.0.1", port: 4000 });
  }
});

test("exact canonical HTTPS and demo loopback HTTP origins are explicit immutable entries", () => {
  const origins = [firstOrigin, secondOrigin, "http://localhost:8081", "http://127.0.0.1:3000", "http://127.255.1.2:3001", "http://[::1]:8081"];
  const actual = readAllowedOrigins(environment(JSON.stringify(origins)));
  assert.deepEqual(actual, origins);
  assert.throws(() => actual.push("https://extra.example.invalid"), TypeError);
  assert.throws(() => readAllowedOrigins({ ...environment('["http://localhost:8081"]'), IMULAB_RUNTIME_MODE: "production" }), { message: configMessage });
  assert.throws(() => validateEnvironment({ ...environment(JSON.stringify([firstOrigin])), IMULAB_RUNTIME_MODE: "production" }), /Production startup is unavailable/);
});

test("invalid syntax, duplicates, noncanonical origins and unsafe HTTP fail with one safe message", () => {
  for (const raw of ["", marker, "{}", "null", '"https://one.example.invalid"', "1", "false", "[null]", "[7]", "[{}]", 7,
    JSON.stringify([firstOrigin, firstOrigin])]) configFailure(raw);
  for (const origin of [
    "*", "null", "https://*.example.invalid", `https://${marker}@example.invalid`, "https://user:pass@example.invalid",
    "https://one.example.invalid/", "https://one.example.invalid/path", "https://one.example.invalid?secret=value",
    "https://one.example.invalid#secret", "HTTPS://one.example.invalid", "https://ONE.example.invalid",
    "https://one.example.invalid:443", "http://localhost:80", " https://one.example.invalid", "https://one.example.invalid\n",
    "data:text/plain,opaque", "file:///local", "https://", "http://example.invalid", "http://192.168.1.2:8081",
    "http://0.0.0.0:8081", "http://[::]:8081", "http://localhost.example.invalid:8081", "http://localhost.:8081",
    "http://127.1:8081", "http://2130706433:8081", "http://[0:0:0:0:0:0:0:1]:8081",
  ]) configFailure(JSON.stringify([origin]));
});

test("origin configuration bounds entries and raw character length before parsing", () => {
  const origins = Array.from({ length: 32 }, (_, index) => `https://origin-${index}.example.invalid`);
  assert.equal(readAllowedOrigins(environment(JSON.stringify(origins))).length, 32);
  configFailure(JSON.stringify([...origins, "https://extra.example.invalid"]));
  assert.deepEqual(readAllowedOrigins(environment("[]" + " ".repeat(8190))), []);
  configFailure("[]" + " ".repeat(8191));
});

test("invalid origin configuration stops real startup before runtime imports, seeding or worker effects", (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-origin-startup-"));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const probe = fileURLToPath(new URL("../fixtures/startup-probe.mjs", import.meta.url));
  for (const raw of [marker, JSON.stringify([`https://${marker}@example.invalid`]), JSON.stringify([firstOrigin, firstOrigin])]) {
    const cwd = fs.mkdtempSync(path.join(directory, "case-"));
    const result = spawnSync(process.execPath, [probe], {
      cwd, env: { ...environment(raw), IMULAB_LAB_DB_PATH: path.join(cwd, "store.json") },
      encoding: "utf8", timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr.trim(), `[IMULAB] ${configMessage}`);
    assert.equal(fs.existsSync(path.join(cwd, "trace.jsonl")), false);
    assert.equal(fs.existsSync(path.join(cwd, "store.json")), false);
    assert.doesNotMatch(result.stderr, /SYNTHETIC_SECRET_ORIGIN/);
  }
});

async function waitUntil(check) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (check()) return;
    await delay(20);
  }
  assert.ok(check(), "Local sockets must settle within two seconds.");
}

async function serve(context, origins = [firstOrigin, secondOrigin, "http://localhost:8081"]) {
  const state = { dispatches: 0, reads: 0, effects: 0, sockets: new Set() };
  const server = http.createServer(createRequestHandler(async (req, res) => {
    state.dispatches += 1;
    if (req.url === "/body") {
      state.reads += 1;
      await readJsonBody(req, { maxBytes: 64, timeoutMs: 100 });
    }
    if (req.url === "/throw") throw new Error(marker);
    if (req.url === "/vary") res.setHeader("Vary", ["Accept-Encoding", "Accept-Language"]);
    if (req.url === "/vary-origin") res.setHeader("Vary", "Accept-Encoding, ORIGIN");
    if (req.url === "/vary-star") res.setHeader("Vary", "*");
    if (req.url.startsWith("/slow/")) await delay(Number(req.url.split("/")[2]) % 5);
    state.effects += 1;
    sendJson(res, 200, { ok: true });
  }, origins));
  server.on("clientError", handleClientError);
  server.on("connection", (socket) => {
    state.sockets.add(socket);
    socket.once("close", () => state.sockets.delete(socket));
  });
  context.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await waitUntil(() => state.sockets.size === 0);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return { state, port: server.address().port };
}

function request(target, options = {}) {
  return new Promise((resolve, reject) => {
    const client = http.request({ hostname: "127.0.0.1", port: target.port, agent: false,
      method: options.method ?? "GET", path: options.path ?? "/health", headers: options.headers }, (response) => {
      let text = "";
      response.on("data", (chunk) => { text += chunk; });
      response.once("error", reject);
      response.once("end", () => resolve({ status: response.statusCode, headers: response.headers, text }));
    });
    client.on("error", reject);
    client.setTimeout(2000, () => client.destroy(new Error("Local origin probe timed out.")));
    client.flushHeaders();
    if (options.body) client.write(options.body);
    if (options.end !== false) client.end();
  });
}

function noGrants(response) {
  assert.equal(Object.keys(response.headers).some((name) => name.startsWith("access-control-")), false);
}

function allowed(response, origin) {
  assert.equal(response.headers["access-control-allow-origin"], origin);
  assert.notEqual(response.headers["access-control-allow-origin"], "*");
  assert.equal(response.headers["access-control-allow-credentials"], undefined);
  assert.ok(response.headers.vary.split(/,\s*/).some((value) => value.toLowerCase() === "origin"));
}

function safeFailure(response, status = 403, code = "FORBIDDEN") {
  assert.equal(response.status, status);
  const body = JSON.parse(response.text);
  assert.deepEqual(Object.keys(body), ["error"]);
  assert.deepEqual(Object.keys(body.error).sort(), ["code", "message", "requestId", "retryable"]);
  assert.equal(body.error.code, code);
  assert.equal(body.error.retryable, false);
  assert.match(body.error.requestId, uuid);
  assert.equal(body.error.requestId, response.headers["x-request-id"]);
  assert.doesNotMatch(response.text, /SYNTHETIC|example\.invalid|localhost|stack|SyntaxError/);
}

test("native and allowed requests preserve behavior; empty policy grants no browser permission", async (context) => {
  const target = await serve(context);
  const native = await request(target, { headers: { Referer: firstOrigin, "X-Forwarded-Host": "one.example.invalid" } });
  assert.equal(native.status, 200);
  noGrants(native);
  for (const origin of [firstOrigin, secondOrigin, "http://localhost:8081"]) {
    const response = await request(target, { headers: { Origin: origin } });
    assert.equal(response.status, 200);
    allowed(response, origin);
    assert.equal(response.headers["access-control-allow-methods"], undefined);
  }
  const empty = await serve(context, []);
  const denied = await request(empty, { headers: { Origin: firstOrigin } });
  safeFailure(denied);
  noGrants(denied);
  assert.equal(empty.state.dispatches, 0);
  assert.equal((await request(empty)).status, 200);
});

test("exact origin and port matching deny null, malformed, unknown and spoofed origins before body read", async (context) => {
  const target = await serve(context);
  for (const origin of ["null", "", "*", `${firstOrigin}/`, `${firstOrigin}:443`, "https://ONE.example.invalid",
    "http://localhost:8082", "http://127.0.0.1:8081", `${firstOrigin} ${secondOrigin}`, `${firstOrigin}, ${secondOrigin}`,
    `https://${marker}.example.invalid`, "https://one.example.invalid.evil.invalid"]) {
    const response = await request(target, { method: "POST", path: "/body", end: false,
      headers: { Origin: origin, "Content-Length": "999999999", Referer: firstOrigin, Host: "one.example.invalid", "X-Forwarded-Origin": firstOrigin, "X-Request-ID": marker } });
    safeFailure(response);
    noGrants(response);
    assert.equal(target.state.dispatches, 0);
    assert.equal(target.state.reads, 0);
    assert.equal(target.state.effects, 0);
  }
  const healthy = await request(target, { headers: { Origin: firstOrigin } });
  assert.equal(healthy.status, 200);
  allowed(healthy, firstOrigin);
});

test("preflight permits only fixed methods and case-insensitive approved headers without dispatch", async (context) => {
  const target = await serve(context);
  for (const method of methods.split(",")) {
    const response = await request(target, { method: "OPTIONS", headers: { Origin: firstOrigin,
      "Access-Control-Request-Method": method, "Access-Control-Request-Headers": "authorization, CONTENT-TYPE, x-lab-webhook-secret" } });
    assert.equal(response.status, 204);
    assert.equal(response.text, "");
    allowed(response, firstOrigin);
    assert.equal(response.headers["access-control-allow-methods"], methods);
    assert.equal(response.headers["access-control-allow-headers"], headers);
  }
  const noRequestedHeaders = await request(target, { method: "OPTIONS", headers: { Origin: secondOrigin, "Access-Control-Request-Method": "GET" } });
  assert.equal(noRequestedHeaders.status, 204);
  allowed(noRequestedHeaders, secondOrigin);
  const plain = await request(target, { method: "OPTIONS" });
  assert.equal(plain.status, 204);
  noGrants(plain);
  assert.equal(target.state.dispatches, 0);
  assert.equal(target.state.reads, 0);
  assert.equal(target.state.effects, 0);
});

test("incomplete, ambiguous and unsupported preflight input denies without reflection or effects", async (context) => {
  const target = await serve(context);
  const base = { Origin: firstOrigin, "Access-Control-Request-Method": "POST" };
  for (const requestHeaders of [
    { Origin: firstOrigin }, { "Access-Control-Request-Method": "POST" }, { "Access-Control-Request-Headers": "Authorization" },
    { ...base, Origin: "null" }, { ...base, "Access-Control-Request-Method": "" },
    ...["HEAD", "TRACE", "CONNECT", "post", "POST, GET"].map((method) => ({ ...base, "Access-Control-Request-Method": method })),
    ...[marker, "Idempotency-Key", "Cookie", "Content-Type,", "", "Authorization, AUTHORIZATION", "Content-Type Authorization"].map((value) => ({ ...base, "Access-Control-Request-Headers": value })),
  ]) {
    const response = await request(target, { method: "OPTIONS", headers: requestHeaders });
    safeFailure(response);
    noGrants(response);
  }
  const notOptions = await request(target, { method: "POST", headers: base });
  safeFailure(notOptions);
  noGrants(notOptions);
  assert.equal(target.state.dispatches, 0);
  assert.equal(target.state.reads, 0);
});

function rawRequest(target, raw) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(target.port, "127.0.0.1");
    let text = "";
    socket.on("error", reject);
    socket.setTimeout(2000, () => socket.destroy(new Error("Raw origin probe timed out.")));
    socket.on("connect", () => socket.write(raw));
    socket.on("data", (chunk) => { text += chunk; });
    socket.on("end", () => {
      const [head, body] = text.split("\r\n\r\n");
      const lines = head.split("\r\n");
      const responseHeaders = Object.fromEntries(lines.slice(1).map((line) => {
        const colon = line.indexOf(":");
        return [line.slice(0, colon).toLowerCase(), line.slice(colon + 1).trim()];
      }));
      resolve({ status: Number(lines[0].split(" ")[1]), headers: responseHeaders, text: body });
    });
  });
}

test("actual duplicate Origin and duplicate preflight fields deny even if individually allowed", async (context) => {
  const target = await serve(context);
  for (const extra of [
    `Origin: ${firstOrigin}`,
    "Access-Control-Request-Method: POST\r\nAccess-Control-Request-Method: POST",
    "Access-Control-Request-Method: POST\r\nAccess-Control-Request-Headers: Content-Type\r\nAccess-Control-Request-Headers: Authorization",
  ]) {
    const response = await rawRequest(target, `OPTIONS / HTTP/1.1\r\nHost: localhost\r\nOrigin: ${firstOrigin}\r\n${extra}\r\nConnection: close\r\n\r\n`);
    safeFailure(response);
    noGrants(response);
  }
  assert.equal(target.state.dispatches, 0);
});

test("Vary preserves other fields, existing Origin and star semantics", async (context) => {
  const target = await serve(context);
  const response = await request(target, { path: "/vary", headers: { Origin: firstOrigin } });
  allowed(response, firstOrigin);
  assert.equal(response.headers.vary, "Accept-Encoding, Accept-Language, Origin");
  const existing = await request(target, { path: "/vary-origin", headers: { Origin: firstOrigin } });
  assert.equal(existing.headers.vary, "Accept-Encoding, ORIGIN");
  const star = await request(target, { path: "/vary-star", headers: { Origin: firstOrigin } });
  assert.equal(star.headers.vary, "*");
  assert.equal(star.headers["access-control-allow-origin"], firstOrigin);
  const native = await request(target, { path: "/vary" });
  noGrants(native);
  assert.equal(native.headers.vary, "Accept-Encoding, Accept-Language, Origin");
  const denied = await request(target, { headers: { Origin: "null" } });
  safeFailure(denied);
  noGrants(denied);
  assert.equal(denied.headers.vary, "Origin");
});

test("safe body and outer-handler errors retain only the admitted request origin and no sensitive logs", async (context) => {
  const logs = [];
  for (const method of ["log", "warn", "error", "info", "debug"]) context.mock.method(console, method, (...values) => logs.push(values.join(" ")));
  const target = await serve(context);
  for (const [origin, options, status, code] of [
    [firstOrigin, { body: `{${marker}` }, 400, "VALIDATION_FAILED"],
    [secondOrigin, { body: marker.repeat(4) }, 413, "PAYLOAD_TOO_LARGE"],
    [firstOrigin, { end: false }, 400, "VALIDATION_FAILED"],
    [secondOrigin, { path: "/throw" }, 500, "INTERNAL_ERROR"],
  ]) {
    const response = await request(target, { method: "POST", path: "/body", ...options, headers: { Origin: origin } });
    safeFailure(response, status, code);
    allowed(response, origin);
    assert.equal((await request(target)).status, 200);
  }
  const native = await request(target, { method: "POST", path: "/body", body: `{${marker}` });
  safeFailure(native, 400, "VALIDATION_FAILED");
  noGrants(native);
  const parser = await rawRequest(target, `POST /body HTTP/1.1\r\nHost: localhost\r\nOrigin: ${firstOrigin}\r\nContent-Length: ${marker}\r\n\r\n`);
  safeFailure(parser, 400, "VALIDATION_FAILED");
  noGrants(parser);
  assert.deepEqual(logs, []);
});

test("concurrent allowed, native and denied requests cannot exchange origin or correlation", async (context) => {
  const target = await serve(context);
  const cases = Array.from({ length: 40 }, (_, index) => [firstOrigin, secondOrigin, undefined, "null"][index % 4]);
  const responses = await Promise.all(cases.map((origin, index) => request(target, {
    path: `/slow/${index}`, headers: origin === undefined ? {} : { Origin: origin },
  })));
  for (const [index, response] of responses.entries()) {
    if (cases[index] === "null") { safeFailure(response); noGrants(response); }
    else if (cases[index] === undefined) { assert.equal(response.status, 200); noGrants(response); }
    else { assert.equal(response.status, 200); allowed(response, cases[index]); }
  }
  assert.equal(new Set(responses.map((response) => response.headers["x-request-id"])).size, 40);
  assert.equal(target.state.dispatches, 30);
});

test("direct helpers grant no CORS permission without admission and handler policies snapshot inputs", async (context) => {
  for (const send of [
    (res) => sendJson(res, 200, {}), (res) => sendError(res, 400, "Synthetic failure."),
    (res) => sendCorsNoContent(res), (res) => sendRequestError({}, res, new RequestBodyError("invalid")),
  ]) {
    const responseHeaders = {};
    send({ setHeader(name, value) { responseHeaders[name.toLowerCase()] = value; },
      writeHead(status, values) { for (const [name, value] of Object.entries(values)) responseHeaders[name.toLowerCase()] = value; }, end() {} });
    noGrants({ headers: responseHeaders });
  }
  const origins = [firstOrigin];
  const target = await serve(context, origins);
  origins.push(secondOrigin);
  safeFailure(await request(target, { headers: { Origin: secondOrigin } }));
  allowed(await request(target, { headers: { Origin: firstOrigin } }), firstOrigin);
});

test("actual server entrypoint wires environment policy before dispatch and leaves the store unchanged on denials/preflight", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "imulab-origin-server-"));
  const database = path.join(directory, "store.json");
  const probe = fileURLToPath(new URL("./server-probe.mjs", import.meta.url));
  const child = fork(probe, [], { cwd: directory, silent: true,
    env: { ...environment(JSON.stringify([firstOrigin])), NODE_ENV: "test", PORT: "4000", HOST: "127.0.0.1", IMULAB_LAB_DB_PATH: database } });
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
  const before = fs.readFileSync(database);
  const native = await request(target);
  assert.equal(native.status, 200);
  noGrants(native);
  assert.equal(native.headers.vary, "Origin");
  const success = await request(target, { headers: { Origin: firstOrigin } });
  assert.equal(success.status, 200);
  allowed(success, firstOrigin);
  const denied = await request(target, { method: "POST", path: "/auth/login", end: false,
    headers: { Origin: `https://${marker}.example.invalid`, "Content-Length": "999999999" } });
  safeFailure(denied);
  noGrants(denied);
  assert.equal(denied.headers.vary, "Origin");
  const preflight = await request(target, { method: "OPTIONS", path: "/auth/login",
    headers: { Origin: firstOrigin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "Content-Type" } });
  assert.equal(preflight.status, 204);
  allowed(preflight, firstOrigin);
  const malformed = await request(target, { method: "POST", path: "/auth/login", body: `{${marker}`,
    headers: { Origin: firstOrigin } });
  safeFailure(malformed, 400, "VALIDATION_FAILED");
  allowed(malformed, firstOrigin);
  assert.deepEqual(fs.readFileSync(database), before);
  assert.doesNotMatch(output, /SYNTHETIC_SECRET_ORIGIN/);
});
