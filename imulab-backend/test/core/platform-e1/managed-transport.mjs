import https from "node:https";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { authOrigin, exactKeys, validCredentials } from "./operator-policy.mjs";

const host = "rmypuzdijophgopiyixy.supabase.co";
const prefix = `${authOrigin}/auth/v1`;
const unavailable = () => new Error("E1 managed transport unavailable.");

export function createManagedTransport(credentials, mode) {
  if (!validCredentials(credentials) || !["observe", "logout-local", "logout-global", "session-anchor"].includes(mode)) throw unavailable();
  const routes = new Map([
    [`${prefix}/.well-known/jwks.json`, ["GET", "jwks"]],
    [`${prefix}/token?grant_type=password`, ["POST", "password"]],
    [`${prefix}/token?grant_type=refresh_token`, ["POST", "refresh"]],
    [`${prefix}/user`, ["GET", "bearer"]],
    [`${prefix}/logout?scope=local`, ["POST", "bearer"]],
    ...(mode === "logout-global" ? [[`${prefix}/logout?scope=global`, ["POST", "bearer"]]] : []),
  ]);
  let calls = 0;
  let busy = false;
  return async (url, options) => {
    const route = typeof url === "string" ? routes.get(url) : null;
    if (!route || !exactKeys(options, ["method", "redirect", "signal", "headers", "body"]) ||
        options.method !== route[0] || options.redirect !== "error" || !(options.signal instanceof AbortSignal) ||
        options.signal.aborted || busy || calls >= 32) throw unavailable();
    const kind = route[1];
    const hasBody = kind === "password" || kind === "refresh";
    const headerNames = ["apikey", ...(hasBody ? ["Content-Type"] : []), ...(kind === "bearer" ? ["Authorization"] : [])];
    if (!exactKeys(options.headers, headerNames) || options.headers.apikey !== credentials.publishableKey ||
        (hasBody && options.headers["Content-Type"] !== "application/json") ||
        (kind === "bearer" && (typeof options.headers.Authorization !== "string" || options.headers.Authorization.length > 16391 ||
          !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(options.headers.Authorization)))) throw unavailable();
    if (hasBody) {
      if (typeof options.body !== "string" || Buffer.byteLength(options.body) > 32768) throw unavailable();
      let body;
      try { body = JSON.parse(options.body); } catch { throw unavailable(); }
      if (kind === "password" && (!exactKeys(body, ["email", "password"]) ||
          ![credentials.identityA, credentials.identityB].some((identity) => body.email === identity.email && body.password === identity.password))) throw unavailable();
      if (kind === "refresh" && (!exactKeys(body, ["refresh_token"]) || typeof body.refresh_token !== "string" ||
          body.refresh_token.length < 1 || body.refresh_token.length > 16384)) throw unavailable();
    } else if (options.body !== undefined) throw unavailable();
    calls += 1;
    busy = true;
    try {
      return await new Promise((resolve, reject) => {
        let request;
        let response;
        let timer;
        let settled = false;
        let size = 0;
        const buffer = Buffer.alloc(65536);
        const finish = (result) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          buffer.fill(0);
          if (result) resolve(result);
          else { response?.destroy(); request?.destroy(); reject(unavailable()); }
        };
        timer = setTimeout(() => finish(), 3000);
        try {
          request = https.request({ protocol: "https:", hostname: host, port: 443, servername: host,
            path: url.slice(authOrigin.length), method: options.method, headers: { ...options.headers },
            agent: false, rejectUnauthorized: true, checkServerIdentity, ca: rootCertificates,
            minVersion: "TLSv1.2", maxHeaderSize: 8192, signal: options.signal }, (incoming) => {
            response = incoming;
            incoming.on("error", () => finish());
            incoming.on("aborted", () => finish());
            if (!Number.isInteger(incoming.statusCode) || incoming.statusCode < 200 || incoming.statusCode > 599 ||
                (incoming.statusCode >= 300 && incoming.statusCode < 400) ||
                (incoming.headers["content-encoding"] && incoming.headers["content-encoding"] !== "identity")) { finish(); return; }
            incoming.on("data", (chunk) => {
              if (settled) return;
              if (!Buffer.isBuffer(chunk) || chunk.length > buffer.length - size) { finish(); return; }
              buffer.set(chunk, size);
              size += chunk.length;
            });
            incoming.once("end", () => {
              if (settled) return;
              try {
                const retry = incoming.headers["retry-after"];
                const headers = typeof retry === "string" && /^\d{1,4}$/.test(retry) ? { "retry-after": retry } : {};
                const emptyStatus = [204, 205, 304].includes(incoming.statusCode);
                if (emptyStatus && size) { finish(); return; }
                finish(new Response(emptyStatus ? null : buffer.subarray(0, size), { status: incoming.statusCode, headers }));
              } catch { finish(); }
            });
          });
          request.on("error", () => finish());
          request.end(options.body);
        } catch { finish(); }
      });
    } finally { busy = false; }
  };
}
