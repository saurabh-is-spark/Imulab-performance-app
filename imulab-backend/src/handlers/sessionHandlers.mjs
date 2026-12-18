import { readJsonBody, requestId, RequestBodyError, sendJson } from "../http.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { performance } from "node:perf_hooks";

const limits = Object.freeze({ maxBytes: 1024, timeoutMs: 1000 });
const routes = Object.freeze({ "/auth/session": { GET: "read", POST: "activate" }, "/auth/logout": { POST: "logout" } });
const errors = Object.freeze({
  INVALID_CREDENTIAL: [401, "Authentication required.", false],
  ACCESS_DENIED: [403, "Access denied.", false],
  NOT_FOUND: [404, "Route not found.", false],
  METHOD_NOT_ALLOWED: [405, "Method not allowed.", false],
  VALIDATION_FAILED: [400, "Invalid request body.", false],
  AUTHENTICATION_UNAVAILABLE: [503, "Authentication is temporarily unavailable.", true],
  STORAGE_UNAVAILABLE: [503, "Session storage is temporarily unavailable.", true],
  TRANSACTION_CONFLICT: [503, "Session storage is temporarily unavailable.", true],
  COMMIT_OUTCOME_UNKNOWN: [503, "Session outcome requires reconciliation.", false],
});

function fail(code) { throw new RepositoryError(code); }

export function bearer(req) {
  const names = [];
  for (let index = 0; index < req.rawHeaders.length; index += 2) names.push(req.rawHeaders[index].toLowerCase());
  if (names.filter(name => name === "authorization").length !== 1 ||
      names.some(name => ["cookie", "proxy-authorization", "x-access-token", "x-auth-token"].includes(name))) fail("INVALID_CREDENTIAL");
  const value = req.headers.authorization;
  if (typeof value !== "string" || value.length > 16391 || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/i.test(value)) {
    fail("INVALID_CREDENTIAL");
  }
  return value.slice(7);
}

export function classifySessionRequest(req) {
  return req.method === "GET" && req.url === "/health" ? "health" : "auth";
}

export function createSessionRoutes(session, { requestMs } = {}) {
  if (!session || !["read", "activate", "logout"].every(name => typeof session[name] === "function") ||
      !Number.isInteger(requestMs) || requestMs < 1 || requestMs > 2147483647) throw new TypeError("Invalid session route configuration.");
  return async (req, res) => {
    const deadline = performance.now() + requestMs;
    res.setHeader("Cache-Control", "no-store");
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const expired = () => performance.now() >= deadline;
    const requireLive = () => {
      if (expired()) cancel();
      if (controller.signal.aborted) fail("AUTHENTICATION_UNAVAILABLE");
    };
    const deadlineResponse = (code = "AUTHENTICATION_UNAVAILABLE") => {
      cancel();
      if (res.destroyed || res.writableEnded) return;
      res.shouldKeepAlive = false;
      res.setHeader("Connection", "close");
      sendJson(res, 503, { error: { code, message: "Session outcome requires reconciliation.",
        requestId: requestId(req), retryable: false } });
    };
    const close = () => { if (!res.writableFinished) cancel(); };
    req.once("aborted", cancel);
    res.once("close", close);
    let fallback;
    const timer = setTimeout(() => {
      cancel();
      fallback = setTimeout(deadlineResponse, 25);
    }, requestMs);
    try {
      if (req.aborted || res.destroyed) cancel();
      if (req.method === "GET" && req.url === "/health") {
        res.shouldKeepAlive = false;
        res.setHeader("Connection", "close");
        requireLive();
        return sendJson(res, 200, { ok: true, service: "imulab-backend" });
      }
      const target = typeof req.url === "string" ? req.url.split("?")[0] : "";
      if (!Object.hasOwn(routes, target)) fail("NOT_FOUND");
      const methods = routes[target];
      if (!Object.hasOwn(methods, req.method)) {
        res.setHeader("Allow", Object.keys(methods).join(", "));
        fail("METHOD_NOT_ALLOWED");
      }
      const token = bearer(req);
      if (req.url !== target) fail("INVALID_CREDENTIAL");
      const contentType = req.headers["content-type"];
      if (req.headers["content-encoding"] && req.headers["content-encoding"] !== "identity" ||
          contentType !== undefined && !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType)) fail("VALIDATION_FAILED");
      const body = await readJsonBody(req, limits);
      requireLive();
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) fail("VALIDATION_FAILED");
      const result = await session[methods[req.method]]({ token, signal: controller.signal });
      if (res.destroyed || res.writableEnded) return;
      requireLive();
      sendJson(res, 200, result);
    } catch (error) {
      if (res.destroyed || res.writableEnded) return;
      const code = error instanceof RepositoryError && Object.hasOwn(errors, error.code) ? error.code : "AUTHENTICATION_UNAVAILABLE";
      const [status, message, retryable] = error instanceof RequestBodyError
        ? [error.status, error.message, false] : errors[code];
      res.shouldKeepAlive = false;
      res.setHeader("Connection", "close");
      if (expired()) return deadlineResponse(code === "COMMIT_OUTCOME_UNKNOWN" ? code : undefined);
      sendJson(res, status, { error: { code: error instanceof RequestBodyError ? error.code : code,
        message, requestId: requestId(req), retryable } });
    } finally {
      clearTimeout(timer);
      clearTimeout(fallback);
      req.off("aborted", cancel);
      res.off("close", close);
    }
  };
}
