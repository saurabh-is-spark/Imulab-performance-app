import { readJsonBody, requestId, RequestBodyError, sendJson } from "../http.mjs";
import { RepositoryError } from "../persistence/errors.mjs";

// Vendor deliveries are small JSON documents; a results body with fifty samples fits comfortably.
const limits = Object.freeze({ maxBytes: 262144, timeoutMs: 10000 });
const errors = Object.freeze({
  UNAUTHENTICATED: [401, "Authentication required.", false],
  ACCESS_DENIED: [403, "Access denied.", false],
  NOT_FOUND: [404, "Route not found.", false],
  VALIDATION_FAILED: [400, "Invalid request body.", false],
  INVALID_INPUT: [400, "Invalid request body.", false],
  EVENT_CONFLICT: [409, "A different delivery with this identity was already received.", false],
  IDEMPOTENCY_CONFLICT: [409, "A different delivery with this identity was already received.", false],
  CAPABILITY_UNAVAILABLE: [503, "This laboratory integration is not enabled.", false],
  DEPENDENCY_UNAVAILABLE: [503, "Laboratory ingestion is temporarily unavailable.", true],
  STORAGE_UNAVAILABLE: [503, "Laboratory ingestion is temporarily unavailable.", true],
  TRANSACTION_CONFLICT: [503, "Laboratory ingestion is temporarily unavailable.", true],
  COMMIT_OUTCOME_UNKNOWN: [503, "Delivery outcome requires reconciliation.", false],
});

/** POST /integrations/:labId/webhooks/results and /status. Service routes: no user credential is accepted here. */
export function createLabIngressRoutes(ingress, { requestMs } = {}) {
  if (typeof ingress?.results !== "function" || typeof ingress?.status !== "function" ||
      !Number.isInteger(requestMs) || requestMs < 1 || requestMs > 2147483647) throw new TypeError("Invalid lab ingress route configuration.");
  return async (req, res, { labId, kind }) => {
    res.setHeader("Cache-Control", "no-store");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestMs);
    const onAbort = () => controller.abort();
    req.once("aborted", onAbort);
    try {
      if (req.headers.authorization !== undefined || req.headers.cookie !== undefined) throw new RepositoryError("UNAUTHENTICATED");
      if (!/^[a-z][a-z0-9_-]{0,63}$/.test(labId)) throw new RepositoryError("NOT_FOUND");
      // Verify before reading the body, so an unauthenticated caller cannot make the server parse anything.
      if (!ingress.verify(req, labId)) {
        const configured = await ingress[kind]({ labId, req, body: null, signal: controller.signal }).catch(error => error);
        throw configured instanceof RepositoryError ? configured : new RepositoryError("UNAUTHENTICATED");
      }
      const contentType = req.headers["content-type"];
      if (req.headers["content-encoding"] && req.headers["content-encoding"] !== "identity" ||
          !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType ?? "")) throw new RepositoryError("VALIDATION_FAILED");
      const body = await readJsonBody(req, limits);
      const result = await ingress[kind]({ labId, req, body, signal: controller.signal });
      if (controller.signal.aborted) throw new RepositoryError("DEPENDENCY_UNAVAILABLE");
      sendJson(res, 200, result);
    } catch (error) {
      if (res.destroyed || res.writableEnded) return;
      const code = error instanceof RequestBodyError ? error.code
        : error instanceof RepositoryError && Object.hasOwn(errors, error.code) ? error.code : "DEPENDENCY_UNAVAILABLE";
      const [status, message, retryable] = error instanceof RequestBodyError ? [error.status, error.message, false]
        : errors[code] ?? errors.DEPENDENCY_UNAVAILABLE;
      res.shouldKeepAlive = false;
      res.setHeader("Connection", "close");
      sendJson(res, status, { error: { code, message, requestId: requestId(req), retryable } });
    } finally {
      clearTimeout(timer);
      req.off("aborted", onAbort);
    }
  };
}
