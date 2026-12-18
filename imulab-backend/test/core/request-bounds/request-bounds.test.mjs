import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { EventEmitter } from "node:events";
import { PassThrough, Readable } from "node:stream";
import { setTimeout as delay, setImmediate as tick } from "node:timers/promises";
import { test } from "node:test";
import {
  BODY_LIMITS, RequestBodyError, createRequestHandler, handleClientError,
  readJsonBody, requestId, sendError, sendJson, sendRequestError,
} from "../../../src/http.mjs";

const sentinel = "SYNTHETIC_TOKEN_HEALTH_PARSER_DETAIL";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const limits = { maxBytes: 64, timeoutMs: 100 };

function failure(status, code) {
  return (error) => {
    assert.ok(error instanceof RequestBodyError);
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    assert.doesNotMatch(error.message, /SYNTHETIC|SyntaxError|JSON|stack/);
    return true;
  };
}

function stream(context, chunks, headers = {}) {
  const input = Readable.from(chunks.map((chunk) => Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
  input.headers = headers;
  context.after(() => input.destroy());
  return input;
}

async function waitUntil(check) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (check()) return;
    await delay(20);
  }
  assert.ok(check(), "Condition must settle within two seconds.");
}

async function serve(context) {
  const state = { sockets: new Set(), reads: 0, finished: 0, effects: 0 };
  const server = http.createServer(createRequestHandler(async (req, res) => {
    if (req.url === "/health") return sendJson(res, 200, { ok: true });
    if (req.url === "/throw") throw new Error(sentinel);
    state.reads += 1;
    try {
      await readJsonBody(req, limits);
      state.effects += 1;
      sendJson(res, 200, { accepted: true });
    } catch (error) {
      if (req.url === "/legacy-catch") return sendError(res, 400, "Invalid JSON body.");
      throw error;
    } finally {
      state.finished += 1;
    }
  }));
  server.on("clientError", handleClientError);
  server.on("connection", (socket) => {
    state.sockets.add(socket);
    socket.once("close", () => state.sockets.delete(socket));
  });
  context.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await waitUntil(() => state.sockets.size === 0 && state.reads === state.finished);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return { server, state, port: server.address().port };
}

function request(target, options = {}) {
  return new Promise((resolve, reject) => {
    const client = http.request({
      hostname: "127.0.0.1", port: target.port, path: options.path ?? "/body",
      method: options.method ?? "POST", agent: false, headers: options.headers,
    }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.once("error", reject);
      response.once("end", () => resolve({
        status: response.statusCode, headers: response.headers,
        text: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    client.on("error", reject);
    client.setTimeout(2000, () => client.destroy(new Error("Bounded client timeout.")));
    client.flushHeaders();
    for (const chunk of options.chunks ?? []) client.write(chunk);
    if (options.end !== false) client.end();
    options.onRequest?.(client);
  });
}

function safeError(response, status, code) {
  assert.equal(response.status, status);
  const payload = JSON.parse(response.text);
  assert.deepEqual(Object.keys(payload), ["error"]);
  assert.deepEqual(Object.keys(payload.error).sort(), ["code", "message", "requestId", "retryable"]);
  assert.equal(payload.error.code, code);
  assert.equal(payload.error.retryable, false);
  assert.match(payload.error.requestId, uuid);
  assert.equal(response.headers["x-request-id"], payload.error.requestId);
  assert.doesNotMatch(response.text, /SYNTHETIC|SyntaxError|stack|Unexpected/);
  return payload.error.requestId;
}

async function healthy(target) {
  const response = await request(target, { path: "/health", method: "GET", headers: { "X-Request-ID": sentinel } });
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.text), { ok: true });
  assert.match(response.headers["x-request-id"], uuid);
  await waitUntil(() => target.state.sockets.size === 0);
}

test("empty, whitespace, JSON primitives and the exact byte limit remain valid", async (context) => {
  for (const [body, value] of [["", {}], [" \n\t", {}], ["null", null], ["true", true], ["[1]", [1]]]) {
    assert.deepEqual(await readJsonBody(stream(context, [body]), limits), value);
  }
  const body = JSON.stringify({ value: "a".repeat(52) });
  assert.equal(Buffer.byteLength(body), limits.maxBytes);
  assert.deepEqual(await readJsonBody(stream(context, [body.slice(0, 7), body.slice(7)]), limits), JSON.parse(body));
});

test("streamed limit counts UTF-8 bytes, not characters or chunks", async (context) => {
  await assert.rejects(readJsonBody(stream(context, [" ".repeat(65)]), limits), failure(413, "PAYLOAD_TOO_LARGE"));
  const body = Buffer.from(JSON.stringify({ value: "€😀" }));
  const byteLimits = { ...limits, maxBytes: body.length };
  assert.deepEqual(await readJsonBody(stream(context, [...body].map((byte) => Buffer.from([byte]))), byteLimits), { value: "€😀" });
  await assert.rejects(readJsonBody(stream(context, [body]), { ...byteLimits, maxBytes: body.length - 1 }), failure(413, "PAYLOAD_TOO_LARGE"));
});

test("already decoded and non-byte streams cannot obscure wire-byte limits", async (context) => {
  const input = Readable.from([JSON.stringify({ value: "€😀" })]);
  context.after(() => input.destroy());
  await assert.rejects(readJsonBody(input, limits), failure(400, "VALIDATION_FAILED"));
  const decoded = new PassThrough();
  decoded.setEncoding("utf8");
  context.after(() => decoded.destroy());
  await assert.rejects(readJsonBody(decoded, limits), failure(400, "VALIDATION_FAILED"));
});

test("known oversize fails before reading; malformed and misleading lengths fail", async (context) => {
  let reads = 0;
  const input = new Readable({ read() { reads += 1; } });
  input.headers = { "content-length": "65" };
  context.after(() => input.destroy());
  await assert.rejects(readJsonBody(input, limits), failure(413, "PAYLOAD_TOO_LARGE"));
  assert.equal(reads, 0);
  for (const length of ["invalid", "-1", "2.0", "", ["2"], "1", "3"]) {
    await assert.rejects(readJsonBody(stream(context, ["{}"], { "content-length": length }), limits), failure(400, "VALIDATION_FAILED"));
  }
  assert.deepEqual(await readJsonBody(stream(context, ["{}"], { "content-length": "2" }), limits), {});
});

test("malformed JSON and malformed UTF-8 never expose parser detail", async (context) => {
  for (const body of [`{${sentinel}`, Buffer.from([0x22, 0xff, 0x22])]) {
    await assert.rejects(readJsonBody(stream(context, [body]), limits), failure(400, "VALIDATION_FAILED"));
  }
});

test("only bounded internal configuration is accepted; headers cannot raise limits", async (context) => {
  for (const configured of [null, {}, { ...limits, maxBytes: 0 }, { ...limits, maxBytes: BODY_LIMITS.maxBytes + 1 },
    { ...limits, timeoutMs: BODY_LIMITS.timeoutMs + 1 }, { ...limits, timeoutMs: 0 },
    { ...limits, timeoutMs: Infinity }, { ...limits, maxBytes: 1.5 }, { ...limits, maxBytes: "64" }]) {
    await assert.rejects(readJsonBody(stream(context, []), configured), TypeError);
  }
  await assert.rejects(readJsonBody(stream(context, [" ".repeat(65)], { "x-max-bytes": "9999999" }), limits), failure(413, "PAYLOAD_TOO_LARGE"));
});

test("absolute deadline ends a drip stream and bounds teardown without an end event", async (context) => {
  const input = new PassThrough();
  const started = performance.now();
  const writer = setInterval(() => input.write(" "), 10);
  context.after(() => { clearInterval(writer); input.destroy(); });
  await assert.rejects(readJsonBody(input, { maxBytes: 1000, timeoutMs: 70 }), failure(400, "VALIDATION_FAILED"));
  clearInterval(writer);
  assert.ok(performance.now() - started < 1000);
  assert.equal(input.listenerCount("data"), 0);
  assert.equal(input.listenerCount("end"), 0);
  assert.equal(input.listenerCount("aborted"), 0);
  assert.equal(input.isPaused(), true);
  await waitUntil(() => input.destroyed && input.listenerCount("close") === 0);
  assert.equal(input.listenerCount("error"), 0);
});

test("success, stream errors and premature close clear read timers and listeners", async (context) => {
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  const timers = new Set();
  context.mock.method(globalThis, "setTimeout", (callback, duration, ...args) => {
    const timer = originalSetTimeout(() => { timers.delete(timer); callback(...args); }, duration);
    timers.add(timer);
    return timer;
  });
  context.mock.method(globalThis, "clearTimeout", (timer) => { timers.delete(timer); originalClearTimeout(timer); });
  const success = stream(context, ["{}"]);
  await readJsonBody(success, limits);
  assert.equal(timers.size, 0);
  for (const reason of [undefined, new Error(sentinel)]) {
    const input = new PassThrough();
    const result = readJsonBody(input, limits);
    input.destroy(reason);
    await assert.rejects(result, failure(400, "VALIDATION_FAILED"));
    await tick();
    assert.equal(timers.size, 0);
    for (const event of ["data", "end", "error", "aborted", "close"]) assert.equal(input.listenerCount(event), 0);
  }
});

test("actual HTTP exact/chunked controls and 413/400 denials recover with unique correlation", async (context) => {
  const target = await serve(context);
  const body = JSON.stringify({ value: "a".repeat(52) });
  assert.equal((await request(target, { headers: { "Content-Length": "64" }, chunks: [body] })).status, 200);
  const multibyte = Buffer.from(JSON.stringify({ value: "€😀" }));
  assert.equal((await request(target, { chunks: [multibyte.subarray(0, 12), multibyte.subarray(12)] })).status, 200);
  const identifiers = new Set();
  for (const [options, status, code] of [
    [{ headers: { "Content-Length": "65", "X-Request-ID": sentinel }, end: false }, 413, "PAYLOAD_TOO_LARGE"],
    [{ chunks: [" ".repeat(32), " ".repeat(33)] }, 413, "PAYLOAD_TOO_LARGE"],
    [{ chunks: [`{${sentinel}`] }, 400, "VALIDATION_FAILED"],
  ]) {
    identifiers.add(safeError(await request(target, options), status, code));
    await healthy(target);
  }
  assert.equal(identifiers.size, 3);
  assert.equal(target.state.effects, 2);
});

test("actual HTTP stalled, slow and too-short declared bodies reach an absolute deadline", async (context) => {
  const target = await serve(context);
  let writer;
  context.after(() => clearInterval(writer));
  for (const options of [
    { end: false },
    { end: false, onRequest(client) { writer = setInterval(() => client.write(" "), 20); } },
    { headers: { "Content-Length": "10" }, chunks: ["{}"] },
  ]) {
    const started = performance.now();
    safeError(await request(target, options), 400, "VALIDATION_FAILED");
    clearInterval(writer);
    assert.ok(performance.now() - started < 1000);
    await healthy(target);
  }
  assert.equal(target.state.effects, 0);
});

test("actual HTTP client abort settles the read without effects or leaked sockets", async (context) => {
  const target = await serve(context);
  const client = http.request({ hostname: "127.0.0.1", port: target.port, method: "POST", agent: false });
  client.on("error", () => {});
  context.after(() => client.destroy());
  client.write(`{"${sentinel}`);
  await waitUntil(() => target.state.reads === 1);
  client.destroy();
  await waitUntil(() => target.state.finished === 1 && target.state.sockets.size === 0);
  assert.equal(target.state.effects, 0);
  await healthy(target);
});

test("actual parser and handler failures omit sensitive detail from responses and logs", async (context) => {
  const logs = [];
  for (const method of ["log", "warn", "error", "info", "debug"]) context.mock.method(console, method, (...values) => logs.push(values.join(" ")));
  const target = await serve(context);
  const identifiers = new Set();
  for (const [headers, body] of [
    [`Content-Length: ${sentinel}`, ""],
    ["Content-Length: 4\r\nTransfer-Encoding: chunked", ""],
    ["Content-Length: 1", "{}"],
  ]) {
    const raw = await new Promise((resolve, reject) => {
      const socket = net.connect(target.port, "127.0.0.1");
      context.after(() => socket.destroy());
      let response = "";
      socket.setTimeout(2000, () => socket.destroy(new Error("Parser response timed out.")));
      socket.on("error", reject);
      socket.on("data", (chunk) => { response += chunk; });
      socket.on("end", () => resolve(response));
      socket.on("connect", () => socket.write(`POST / HTTP/1.1\r\nHost: localhost\r\n${headers}\r\nX-Request-ID: ${sentinel}\r\n\r\n${body}`));
    });
    assert.match(raw, /^HTTP\/1.1 400 /);
    const [head, text] = raw.split("\r\n\r\n");
    const correlation = head.match(/X-Request-ID: ([^\r]+)/)[1];
    identifiers.add(safeError({ status: 400, text, headers: { "x-request-id": correlation } }, 400, "VALIDATION_FAILED"));
    await healthy(target);
  }
  identifiers.add(safeError(await request(target, { path: "/throw" }), 500, "INTERNAL_ERROR"));
  await healthy(target);
  identifiers.add(safeError(await request(target, { chunks: [`{${sentinel}`] }), 400, "VALIDATION_FAILED"));
  await healthy(target);
  identifiers.add(safeError(await request(target, { chunks: [sentinel.repeat(2)] }), 413, "PAYLOAD_TOO_LARGE"));
  await healthy(target);
  assert.equal(identifiers.size, 6);
  assert.deepEqual(logs, []);
});

test("legacy caller masking remains explicit pending the TL router adapter", async (context) => {
  const target = await serve(context);
  const response = await request(target, { path: "/legacy-catch", headers: { "Content-Length": "65" }, end: false });
  assert.equal(response.status, 400);
  assert.deepEqual(JSON.parse(response.text), { error: "Invalid JSON body." });
  await healthy(target);
});

test("safe response helpers avoid repeat writes and never trust inbound correlation", () => {
  const req = { headers: { "x-request-id": sentinel } };
  assert.match(requestId(req), uuid);
  assert.equal(requestId(req), requestId(req));
  assert.notEqual(requestId(req), requestId({}));
  for (const res of [{ destroyed: true }, { writableEnded: true }, { socket: { writableEnded: true } }]) {
    sendRequestError(req, res, new Error(sentinel));
    sendJson(res, 200, {});
  }
  let destroyed = false;
  sendRequestError(req, { headersSent: true, destroy() { destroyed = true; } }, new Error(sentinel));
  assert.equal(destroyed, true);
});

test("duplicate parser failures produce one safe response and clear their close timer", (context) => {
  const socket = new EventEmitter();
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  const timers = new Set();
  context.mock.method(globalThis, "setTimeout", (callback, duration) => {
    const timer = originalSetTimeout(callback, duration);
    timers.add(timer);
    return timer;
  });
  context.mock.method(globalThis, "clearTimeout", (timer) => { timers.delete(timer); originalClearTimeout(timer); });
  const writes = [];
  Object.assign(socket, {
    writable: true, end(payload) { writes.push(payload); },
    destroy() { socket.emit("close"); },
  });
  context.after(() => { for (const timer of timers) originalClearTimeout(timer); });
  handleClientError(new Error(sentinel), socket);
  handleClientError(new Error(sentinel), socket);
  assert.equal(writes.length, 1);
  assert.doesNotMatch(writes[0], /SYNTHETIC/);
  assert.equal(timers.size, 1);
  socket.destroy();
  assert.equal(timers.size, 0);
  assert.equal(socket.listenerCount("close"), 0);
});
