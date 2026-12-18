import { readJsonBody, requestId, RequestBodyError, sendJson } from "../http.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { bearer } from "./sessionHandlers.mjs";

// 64 KiB covers the largest profile the field limits allow even if every character is escaped (about 49 KB).
const limits = Object.freeze({ maxBytes: 65536, timeoutMs: 2000 });
const methods = Object.freeze({ GET: "read", PUT: "save" });
const errors = Object.freeze({
  INVALID_CREDENTIAL: [401, "Authentication required.", false],
  ACCESS_DENIED: [403, "Access denied.", false],
  NOT_FOUND: [404, "Route not found.", false],
  METHOD_NOT_ALLOWED: [405, "Method not allowed.", false],
  VALIDATION_FAILED: [400, "Invalid request body.", false],
  STALE_REVISION: [409, "Profile has changed. Reload and try again.", false],
  IDEMPOTENCY_CONFLICT: [409, "This save was already used for a different change.", false],
  UNIQUE_CONFLICT: [409, "Profile has changed. Reload and try again.", false],
  AUTHENTICATION_UNAVAILABLE: [503, "Authentication is temporarily unavailable.", true],
  STORAGE_UNAVAILABLE: [503, "Profile storage is temporarily unavailable.", true],
  TRANSACTION_CONFLICT: [503, "Profile storage is temporarily unavailable.", true],
  COMMIT_OUTCOME_UNKNOWN: [503, "Profile outcome requires reconciliation.", false],
});

export function isProfileRequest(req) {
  return typeof req.url === "string" && req.url.split("?")[0] === "/profile";
}

export function createProfileRoutes(profile, { requestMs } = {}) {
  if (typeof profile?.read !== "function" || typeof profile?.save !== "function" ||
      !Number.isInteger(requestMs) || requestMs < 1 || requestMs > 2147483647) throw new TypeError("Invalid profile route configuration.");
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestMs);
    const onAbort = () => controller.abort();
    req.once("aborted", onAbort);
    try {
      if (!Object.hasOwn(methods, req.method)) {
        res.setHeader("Allow", Object.keys(methods).join(", "));
        throw new RepositoryError("METHOD_NOT_ALLOWED");
      }
      const token = bearer(req);
      if (req.url !== "/profile") throw new RepositoryError("INVALID_CREDENTIAL");
      const contentType = req.headers["content-type"];
      if (req.headers["content-encoding"] && req.headers["content-encoding"] !== "identity" ||
          contentType !== undefined && !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType)) throw new RepositoryError("VALIDATION_FAILED");
      const body = await readJsonBody(req, limits);
      let result;
      if (req.method === "GET") {
        if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) throw new RepositoryError("VALIDATION_FAILED");
        result = await profile.read({ token, signal: controller.signal });
      } else {
        result = await profile.save({ token, signal: controller.signal, body });
      }
      if (controller.signal.aborted) throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
      sendJson(res, 200, result);
    } catch (error) {
      if (res.destroyed || res.writableEnded) return;
      const code = error instanceof RequestBodyError ? error.code
        : error instanceof RepositoryError && Object.hasOwn(errors, error.code) ? error.code : "AUTHENTICATION_UNAVAILABLE";
      const [status, message, retryable] = error instanceof RequestBodyError ? [error.status, error.message, false]
        : errors[code] ?? errors.AUTHENTICATION_UNAVAILABLE;
      res.shouldKeepAlive = false;
      res.setHeader("Connection", "close");
      sendJson(res, status, { error: { code, message, requestId: requestId(req), retryable } });
    } finally {
      clearTimeout(timer);
      req.off("aborted", onAbort);
    }
  };
}
