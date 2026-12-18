import { readJsonBody, requestId, RequestBodyError, sendJson } from "../http.mjs";
import { RepositoryError } from "../persistence/errors.mjs";
import { bearer } from "./sessionHandlers.mjs";

const limits = Object.freeze({ maxBytes: 4096, timeoutMs: 2000 });
const errors = Object.freeze({
  INVALID_CREDENTIAL: [401, "Authentication required.", false],
  ACCESS_DENIED: [403, "Access denied.", false],
  NOT_FOUND: [404, "Not found.", false],
  VALIDATION_FAILED: [400, "Invalid request body.", false],
  PROFILE_INCOMPLETE: [409, "Complete your name, date of birth and sex before ordering.", false],
  ORDER_IN_PROGRESS: [409, "An order is already being placed. Check your orders before placing another.", false],
  INVALID_INPUT: [409, "The order could not be placed just now. Check your profile and your orders, then try again.", true],
  IDEMPOTENCY_CONFLICT: [409, "This request key was already used for a different order.", false],
  UNIQUE_CONFLICT: [409, "The order could not be reserved. Try again.", true],
  CAPABILITY_UNAVAILABLE: [503, "Laboratory ordering is not enabled.", false],
  AUTHENTICATION_UNAVAILABLE: [503, "Authentication is temporarily unavailable.", true],
  STORAGE_UNAVAILABLE: [503, "Order storage is temporarily unavailable.", true],
  TRANSACTION_CONFLICT: [503, "Order storage is temporarily unavailable.", true],
  COMMIT_OUTCOME_UNKNOWN: [503, "Order outcome requires reconciliation. Check your orders.", false],
});

/** POST /clients/:clientId/orders places an order for the athlete's own account; GET lists their orders. */
export function createLabOrderRoutes(orders, { requestMs } = {}) {
  if (typeof orders?.place !== "function" || typeof orders?.list !== "function" ||
      !Number.isInteger(requestMs) || requestMs < 1 || requestMs > 2147483647) throw new TypeError("Invalid order route configuration.");
  return async (req, res, { clientId, query }) => {
    res.setHeader("Cache-Control", "no-store");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestMs);
    const onAbort = () => controller.abort();
    req.once("aborted", onAbort);
    try {
      const token = bearer(req);
      if (query) throw new RepositoryError("VALIDATION_FAILED");
      let result; let status = 200;
      if (req.method === "GET") {
        result = await orders.list({ token, signal: controller.signal, clientId });
      } else {
        const contentType = req.headers["content-type"];
        if (req.headers["content-encoding"] && req.headers["content-encoding"] !== "identity" ||
            !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType ?? "")) throw new RepositoryError("VALIDATION_FAILED");
        const body = await readJsonBody(req, limits);
        result = await orders.place({ token, signal: controller.signal, clientId, body });
        status = 201;
      }
      if (controller.signal.aborted) throw new RepositoryError("AUTHENTICATION_UNAVAILABLE");
      sendJson(res, status, result);
    } catch (error) {
      if (res.destroyed || res.writableEnded) return;
      const code = error instanceof RequestBodyError ? error.code
        : error instanceof RepositoryError && Object.hasOwn(errors, error.code) ? error.code : "AUTHENTICATION_UNAVAILABLE";
      const [status, message, retryable] = error instanceof RequestBodyError ? [error.status, error.message, false] : errors[code];
      res.shouldKeepAlive = false;
      res.setHeader("Connection", "close");
      sendJson(res, status, { error: { code, message, requestId: requestId(req), retryable, ...(Array.isArray(error?.missing) ? { missing: error.missing } : {}) } });
    } finally {
      clearTimeout(timer);
      req.off("aborted", onAbort);
    }
  };
}
