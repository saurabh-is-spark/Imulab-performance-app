import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

export const BODY_LIMITS = Object.freeze({ maxBytes: 262144, timeoutMs: 10000 });
const requestIds = new WeakMap();
const failedSockets = new WeakSet();
const responseOrigins = new WeakMap();
const allowedMethods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const allowedHeaders = ["Content-Type", "Authorization", "X-Lab-Webhook-Secret"];
const admissionLimits = Object.freeze([
  Object.freeze({ capacity: 120, perMinute: 120, active: 8 }),
  Object.freeze({ capacity: 12, perMinute: 12, active: 2 }),
  Object.freeze({ capacity: 24, perMinute: 12, active: 2 }),
  Object.freeze({ capacity: 120, perMinute: 120, active: 2 }),
  // Refused requests (unknown path, wrong method, unavailable route): bounded on their own, so probing
  // cannot exhaust sign-in capacity and sign-in traffic cannot be starved by probing.
  Object.freeze({ capacity: 60, perMinute: 60, active: 4 }),
]);
const failures = Object.freeze({
  oversized: [413, "PAYLOAD_TOO_LARGE", "Request body is too large."],
  invalid: [400, "VALIDATION_FAILED", "Invalid request body."],
  incomplete: [400, "VALIDATION_FAILED", "Incomplete request body."],
});

export class RequestBodyError extends Error {
  constructor(reason) {
    const [status, code, message] = Object.hasOwn(failures, reason) ? failures[reason] : failures.invalid;
    super(message);
    this.name = "RequestBodyError";
    this.status = status;
    this.code = code;
  }
}

export function requestId(req) {
  if (!requestIds.has(req)) requestIds.set(req, randomUUID());
  return requestIds.get(req);
}

export function createRequestAdmission({ now = () => performance.now() } = {}) {
  const buckets = admissionLimits.map((limit) => ({ tokens: limit.capacity, active: 0 }));
  let previous;
  return Object.freeze({
    acquire(group) {
      let indexes;
      if (group === "health") indexes = [3];
      else if (group === "standard") indexes = [0];
      else if (group === "auth") indexes = [0, 1];
      else if (group === "expensive") indexes = [0, 2];
      else if (group === "refused") indexes = [4];
      else return { accepted: false, retryAfter: 1 };
      let current;
      try { current = now(); }
      catch { return { accepted: false, retryAfter: 1 }; }
      if (!Number.isFinite(current) || current < 0 || (previous !== undefined && current < previous)) {
        return { accepted: false, retryAfter: 1 };
      }
      const elapsed = previous === undefined ? 0 : current - previous;
      for (const [index, bucket] of buckets.entries()) {
        const limit = admissionLimits[index];
        bucket.tokens = Math.min(limit.capacity, bucket.tokens + elapsed / 60000 * limit.perMinute);
      }
      previous = current;
      let retryAfter = 0;
      for (const index of indexes) {
        const bucket = buckets[index];
        const limit = admissionLimits[index];
        if (bucket.tokens < 1) retryAfter = Math.max(retryAfter, Math.ceil((1 - bucket.tokens) * 60 / limit.perMinute));
        if (bucket.active >= limit.active) retryAfter = Math.max(retryAfter, 1);
      }
      if (retryAfter > 0) return { accepted: false, retryAfter };
      for (const index of indexes) {
        buckets[index].tokens -= 1;
        buckets[index].active += 1;
      }
      let released = false;
      return {
        accepted: true,
        release() {
          if (released) return;
          released = true;
          for (const index of indexes) buckets[index].active -= 1;
        },
      };
    },
  });
}

function holdAdmission(res, release) {
  let routeSettled = false;
  let responseSettled = Boolean(res.writableFinished || res.destroyed);
  const releaseIfSettled = () => {
    if (routeSettled && responseSettled) release();
  };
  const onResponseSettled = () => {
    responseSettled = true;
    res.off?.("finish", onResponseSettled);
    res.off?.("close", onResponseSettled);
    releaseIfSettled();
  };
  if (!responseSettled) {
    res.once?.("finish", onResponseSettled);
    res.once?.("close", onResponseSettled);
  }
  return () => {
    routeSettled = true;
    releaseIfSettled();
  };
}

function stopReading(req) {
  req.pause();
  if (req.destroyed) return;
  const ignoreError = () => {};
  const cleanup = () => {
    clearTimeout(timer);
    req.off("error", ignoreError);
    req.off("close", cleanup);
  };
  const timer = setTimeout(() => {
    req.destroy();
    setImmediate(cleanup);
  }, 1000);
  req.on("error", ignoreError);
  req.once("close", cleanup);
}

function corsHeaders(res) {
  const policy = responseOrigins.get(res);
  if (!policy) return {};
  const current = res.getHeader?.("Vary");
  const vary = (Array.isArray(current) ? current.join(",") : String(current ?? ""))
    .split(",").map((value) => value.trim()).filter(Boolean);
  if (!vary.some((value) => value === "*" || value.toLowerCase() === "origin")) vary.push("Origin");
  const headers = { Vary: vary.join(", ") };
  if (policy.origin) headers["Access-Control-Allow-Origin"] = policy.origin;
  if (policy.preflight) {
    headers["Access-Control-Allow-Methods"] = allowedMethods.join(",");
    headers["Access-Control-Allow-Headers"] = allowedHeaders.join(", ");
  }
  return headers;
}

function singleHeader(req, name) {
  let count = 0;
  for (let index = 0; index < (req.rawHeaders?.length ?? 0); index += 2) {
    if (req.rawHeaders[index].toLowerCase() === name) count += 1;
  }
  const value = req.headers?.[name];
  return count > 1 || (value !== undefined && typeof value !== "string") ? null : value;
}

function admitOrigin(req, res, origins) {
  const origin = singleHeader(req, "origin");
  const method = singleHeader(req, "access-control-request-method");
  const headers = singleHeader(req, "access-control-request-headers");
  if (origin !== undefined && !origins.has(origin)) return false;
  const preflight = method !== undefined || headers !== undefined || (req.method === "OPTIONS" && origin !== undefined);
  if (preflight) {
    if (req.method !== "OPTIONS" || !origin || !allowedMethods.includes(method)) return false;
    if (headers !== undefined) {
      if (typeof headers !== "string") return false;
      const requested = headers.split(",").map((value) => value.trim().toLowerCase());
      if (new Set(requested).size !== requested.length ||
          requested.some((value) => !allowedHeaders.some((allowed) => allowed.toLowerCase() === value))) return false;
    }
  }
  responseOrigins.set(res, { origin, preflight });
  return true;
}

export async function readJsonBody(req, limits = BODY_LIMITS) {
  const { maxBytes, timeoutMs } = limits ?? {};
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > BODY_LIMITS.maxBytes ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > BODY_LIMITS.timeoutMs) {
    throw new TypeError("Invalid internal request body limits.");
  }
  return new Promise((resolve, reject) => {
    let body;
    let received = 0;
    let settled = false;
    const expiresAt = performance.now() + timeoutMs;
    const header = req.headers?.["content-length"];
    const declared = header === undefined ? null : Number(header);
    const cleanup = () => {
      clearTimeout(timer);
      req.off("data", onData);
      req.off("end", onEnd);
      req.off("error", onFailure);
      req.off("aborted", onFailure);
      req.off("close", onClose);
      body = undefined;
    };
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) { stopReading(req); reject(error); }
      else resolve(value);
    };
    const onFailure = () => finish(new RequestBodyError("incomplete"));
    const onClose = () => { if (!req.readableEnded) onFailure(); };
    const onData = (chunk) => {
      if (performance.now() >= expiresAt) return onFailure();
      if (!Buffer.isBuffer(chunk)) return finish(new RequestBodyError("invalid"));
      if (chunk.length > maxBytes - received) return finish(new RequestBodyError("oversized"));
      if (declared !== null && chunk.length > declared - received) return finish(new RequestBodyError("invalid"));
      if (chunk.length === 0) return;
      body ??= Buffer.allocUnsafe(maxBytes);
      chunk.copy(body, received);
      received += chunk.length;
    };
    const onEnd = () => {
      if (performance.now() >= expiresAt || (declared !== null && received !== declared)) return onFailure();
      try {
        const raw = body ? new TextDecoder("utf-8", { fatal: true }).decode(body.subarray(0, received)).trim() : "";
        const value = raw ? JSON.parse(raw) : {};
        if (performance.now() >= expiresAt) return onFailure();
        finish(null, value);
      } catch { finish(new RequestBodyError("invalid")); }
    };
    const timer = setTimeout(onFailure, timeoutMs);
    req.once("error", onFailure);
    req.once("aborted", onFailure);
    req.once("close", onClose);
    req.once("end", onEnd);
    if (header !== undefined && (typeof header !== "string" || !/^\d+$/.test(header))) return finish(new RequestBodyError("invalid"));
    if (declared > maxBytes) return finish(new RequestBodyError("oversized"));
    if (req.destroyed || req.aborted || req.readableEncoding) return onFailure();
    if (req.readableEnded) return onEnd();
    req.on("data", onData);
  });
}

export function sendRequestError(req, res, error) {
  const failure = error instanceof RequestBodyError ? error : null;
  sendSafeError(req, res, failure?.status ?? 500, failure?.code ?? "INTERNAL_ERROR", failure?.message ?? "Request failed.");
}

function sendSafeError(req, res, status, code, message, retryable = false) {
  if (res.destroyed || res.writableEnded || res.socket?.writableEnded) return;
  if (res.headersSent) { res.destroy(); return; }
  res.shouldKeepAlive = false;
  res.setHeader("Connection", "close");
  res.setHeader("X-Request-ID", requestId(req));
  sendJson(res, status, { error: {
    code, message,
    requestId: requestId(req), retryable,
  } });
}

export function createRequestHandler(routeRequest, allowedOrigins = [], { admission, classifyRequest } = {}) {
  const origins = new Set(allowedOrigins);
  return async (req, res) => {
    const correlation = requestId(req);
    res.setHeader?.("X-Request-ID", correlation);
    responseOrigins.set(res, {});
    let settleRoute;
    try {
      if (!admitOrigin(req, res, origins)) {
        stopReading(req);
        sendSafeError(req, res, 403, "FORBIDDEN", "Request origin is not permitted.");
        return;
      }
      for (const [name, value] of Object.entries(corsHeaders(res))) res.setHeader?.(name, value);
      if (req.method === "OPTIONS") {
        stopReading(req);
        res.shouldKeepAlive = false;
        res.setHeader?.("Connection", "close");
        sendCorsNoContent(res);
        return;
      }
      if (admission) {
        const decision = admission.acquire(classifyRequest?.(req));
        if (!decision.accepted) {
          stopReading(req);
          res.setHeader("Retry-After", String(decision.retryAfter));
          res.setHeader("Cache-Control", "no-store");
          sendSafeError(req, res, 429, "RATE_LIMITED", "Request capacity is temporarily unavailable.", true);
          return;
        }
        settleRoute = holdAdmission(res, decision.release);
      }
      await routeRequest(req, res);
    }
    catch (error) { sendRequestError(req, res, error); }
    finally { settleRoute?.(); }
  };
}

export function handleClientError(error, socket) {
  if (failedSockets.has(socket)) return;
  failedSockets.add(socket);
  if (socket.destroyed || socket.writableEnded || !socket.writable || error?.code === "ECONNRESET") { socket.destroy(); return; }
  const correlation = randomUUID();
  const payload = JSON.stringify({ error: { code: "VALIDATION_FAILED", message: "Invalid request.", requestId: correlation, retryable: false } });
  socket.end(`HTTP/1.1 400 Bad Request\r\nConnection: close\r\nCache-Control: no-store\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(payload)}\r\nX-Request-ID: ${correlation}\r\n\r\n${payload}`);
  const timer = setTimeout(() => socket.destroy(), 1000);
  socket.once("close", () => clearTimeout(timer));
}

export function sendJson(res, statusCode, body) {
  if (res.destroyed || res.writableEnded || res.socket?.writableEnded) return;
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    ...corsHeaders(res),
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

export function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

export function pathParts(urlString) {
  const url = new URL(urlString, "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean);
  return { url, parts };
}

export function sendCorsNoContent(res) {
  res.writeHead(204, corsHeaders(res));
  res.end();
}
