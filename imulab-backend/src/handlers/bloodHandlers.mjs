import { requestId, sendJson } from "../http.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { bearer } from "./sessionHandlers.mjs";

const errors = Object.freeze({
  INVALID_CREDENTIAL: [401, "Authentication required.", false],
  ACCESS_DENIED: [403, "Access denied.", false],
  NOT_FOUND: [404, "Not found.", false],
  VALIDATION_FAILED: [400, "Invalid request.", false],
  AUTHENTICATION_UNAVAILABLE: [503, "Authentication is temporarily unavailable.", true],
  STORAGE_UNAVAILABLE: [503, "Results storage is temporarily unavailable.", true],
  TRANSACTION_CONFLICT: [503, "Results storage is temporarily unavailable.", true],
  RESULT_TOO_LARGE: [503, "Results storage is temporarily unavailable.", false],
});

/** GET /clients/:clientId/panels and GET /clients/:clientId/panels/:panelId for the athlete's own results. */
export function createBloodRoutes(blood, { requestMs } = {}) {
  if (typeof blood?.list !== "function" || typeof blood?.read !== "function" ||
      !Number.isInteger(requestMs) || requestMs < 1 || requestMs > 2147483647) throw new TypeError("Invalid blood route configuration.");
  return async (req, res, { clientId, panelId, query }) => {
    res.setHeader("Cache-Control", "no-store");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestMs);
    const onAbort = () => controller.abort();
    req.once("aborted", onAbort);
    try {
      const token = bearer(req);
      if (query) throw new RepositoryError("VALIDATION_FAILED");
      const result = panelId === undefined
        ? await blood.list({ token, signal: controller.signal, clientId })
        : await blood.read({ token, signal: controller.signal, clientId, panelId });
      if (controller.signal.aborted) throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
      sendJson(res, 200, result);
    } catch (error) {
      if (res.destroyed || res.writableEnded) return;
      const code = error instanceof RepositoryError && Object.hasOwn(errors, error.code) ? error.code : "AUTHENTICATION_UNAVAILABLE";
      const [status, message, retryable] = errors[code];
      res.shouldKeepAlive = false;
      res.setHeader("Connection", "close");
      sendJson(res, status, { error: { code, message, requestId: requestId(req), retryable } });
    } finally {
      clearTimeout(timer);
      req.off("aborted", onAbort);
    }
  };
}
