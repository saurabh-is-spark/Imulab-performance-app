// CORE-07 transport: every protected call carries the current session credential, or is not sent.
// Dependency-free so it can be checked under plain Node. It never falls back to mock or demo data.

export type ClientErrorCode =
  | "AUTH_REQUIRED"
  | "SESSION_EXPIRED"
  | "ACCESS_DENIED"
  | "CONFLICT"
  | "REJECTED"
  | "UNAVAILABLE";

const MESSAGES: Record<ClientErrorCode, string> = {
  AUTH_REQUIRED: "Please sign in again.",
  SESSION_EXPIRED: "Your session has ended. Please sign in again.",
  ACCESS_DENIED: "You do not have access to this.",
  CONFLICT: "This changed on another device. Reload and try again.",
  REJECTED: "The request was not accepted.",
  UNAVAILABLE: "The service is unavailable. Try again.",
};

export class ClientRequestError extends Error {
  code: ClientErrorCode;
  status: number;
  serverCode: string | null;

  constructor(code: ClientErrorCode, status = 0, serverCode: string | null = null) {
    super(MESSAGES[code]);
    this.name = "ClientRequestError";
    this.code = code;
    this.status = status;
    this.serverCode = serverCode;
  }
}

export type AuthenticatedClientOptions = {
  baseUrl: string;
  getToken: () => string | null | undefined;
  /** Called once per 401 so the app can clear the session and scoped caches. */
  onUnauthorized?: () => void | Promise<void>;
  /**
   * On a 401 the request is retried once with the token this returns. Null means the session cannot be
   * renewed (the 401 stands); throwing means renewal was unavailable (nothing is cleared).
   */
  refresh?: () => Promise<string | null>;
  /**
   * Identifies the current session. If it changes while a request is in flight (sign-out, lock, another
   * account), the request ends as SESSION_EXPIRED without renewing, retrying or clearing the new session.
   */
  getEpoch?: () => number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type RequestOptions = { method?: "GET" | "POST" | "PUT"; body?: unknown };

const TOKEN_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const SERVER_CODE_PATTERN = /^[A-Z][A-Z_]{0,39}$/;

export function createAuthenticatedClient(options: AuthenticatedClientOptions) {
  const baseUrl = options.baseUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/\s\\?#@]+$/.test(baseUrl)) throw new TypeError("Invalid API origin.");
  const timeoutMs = options.timeoutMs ?? 8000;
  const fetchImpl = options.fetchImpl ?? fetch;

  type Reply = { status: number; ok: boolean; text: string };

  async function send(path: string, init: RequestOptions, token: string): Promise<Reply> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    // A deadline that does not depend on the platform honouring the abort signal: a fetch or body read that
    // ignores it still ends when the timer fires.
    const deadline = new Promise<never>((_, reject) => {
      controller.signal.addEventListener("abort", () => reject(new Error("timeout")));
    });
    deadline.catch(() => {});
    try {
      // The body is read here, under the same deadline, so a stalled response cannot hang the caller.
      const response = await Promise.race([deadline, fetchImpl(`${baseUrl}${path}`, {
        method: init.method ?? "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        redirect: "error",
        cache: "no-store",
        signal: controller.signal,
      })]);
      return { status: response.status, ok: response.ok, text: await Promise.race([deadline, response.text()]) };
    } catch {
      // Transport errors can carry URLs or fragments; expose nothing.
      throw new ClientRequestError("UNAVAILABLE");
    } finally {
      clearTimeout(timer);
    }
  }

  async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
    // Only same-origin absolute paths: a caller can never aim the credential at another host.
    // Same-origin absolute path, no query, fragment, percent-encoding or credential characters. Colons and dots
    // are allowed inside a segment because server record identifiers carry them; dot segments are not.
    if (!/^\/[A-Za-z0-9/_.:-]*$/.test(path) || /\/\/|\/\.\.?(\/|$)/.test(path)) throw new ClientRequestError("REJECTED");
    const token = options.getToken();
    if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) throw new ClientRequestError("AUTH_REQUIRED");

    const epoch = options.getEpoch?.();
    const sameSession = () => options.getEpoch === undefined || options.getEpoch() === epoch;
    let response = await send(path, init, token);
    if (response.status === 401 && !sameSession()) throw new ClientRequestError("SESSION_EXPIRED", 401);
    if (response.status === 401 && options.refresh) {
      let renewed: string | null;
      try {
        renewed = await options.refresh();
      } catch {
        throw new ClientRequestError("UNAVAILABLE");
      }
      if (!sameSession()) throw new ClientRequestError("SESSION_EXPIRED", 401);
      if (typeof renewed === "string" && TOKEN_PATTERN.test(renewed) && renewed !== token) {
        response = await send(path, init, renewed);
      }
    }

    if (response.status === 401) {
      if (sameSession()) {
        try { await options.onUnauthorized?.(); } catch { /* clearing must not mask the 401 */ }
      }
      throw new ClientRequestError("SESSION_EXPIRED", 401);
    }
    if (response.status === 403) throw new ClientRequestError("ACCESS_DENIED", 403);
    if (response.status === 409) throw new ClientRequestError("CONFLICT", 409, readServerCode(response.text));
    if (response.status >= 400 && response.status < 500) throw new ClientRequestError("REJECTED", response.status);
    if (!response.ok) throw new ClientRequestError("UNAVAILABLE", response.status);
    try {
      return JSON.parse(response.text) as T;
    } catch {
      throw new ClientRequestError("UNAVAILABLE", response.status);
    }
  }

  return Object.freeze({ request });
}

function readServerCode(text: string): string | null {
  try {
    const code = JSON.parse(text)?.error?.code;
    return typeof code === "string" && SERVER_CODE_PATTERN.test(code) ? code : null;
  } catch {
    return null;
  }
}

export { TOKEN_PATTERN };
