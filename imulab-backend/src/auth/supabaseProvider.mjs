import https from "node:https";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { performance } from "node:perf_hooks";
import { createLocalJWKSet, decodeProtectedHeader, jwtVerify } from "jose";
import { RepositoryError } from "../persistence/errors.mjs";

const failure = (code = "AUTHENTICATION_UNAVAILABLE") => Object.assign(new RepositoryError(code), { status: code === "INVALID_CREDENTIAL" ? 401 : 503 });
const invalid = () => { throw failure("INVALID_CREDENTIAL"); };
const integer = value => Number.isSafeInteger(value) && value >= 0;
const uuid = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const credentialCodes = new Set(["bad_jwt", "session_not_found", "user_not_found", "user_banned", "invalid_credentials",
  "refresh_token_not_found", "refresh_token_already_used"]);
const invalidJoseCodes = new Set(["ERR_JWS_INVALID", "ERR_JWT_INVALID", "ERR_JOSE_ALG_NOT_ALLOWED",
  "ERR_JWS_SIGNATURE_VERIFICATION_FAILED", "ERR_JWT_EXPIRED", "ERR_JWT_CLAIM_VALIDATION_FAILED",
  "ERR_JWKS_NO_MATCHING_KEY", "ERR_JOSE_NOT_SUPPORTED"]);

function credentialErrorCode(data, status) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const legacy = Object.hasOwn(data, "error_code");
  const candidate = legacy ? data.error_code : data.code;
  if (!credentialCodes.has(candidate)) return null;
  if (legacy && Object.hasOwn(data, "code") && data.code !== status && data.code !== candidate) return null;
  return candidate;
}

function configuration(input) {
  if (!input || !/^[a-z0-9]{20}$/.test(input.projectRef ?? "") ||
      input.issuer !== `https://${input.projectRef}.supabase.co/auth/v1` ||
      input.jwksUrl !== `${input.issuer}/.well-known/jwks.json` ||
      typeof input.publishableKey !== "string" || input.publishableKey.length > 4096 ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(input.publishableKey)) throw failure();
  const limits = input.budgets;
  if (!limits || !["requestMs", "responseBytes", "headerBytes", "jwksCacheMs", "jwksCooldownMs", "jwksMaxKeys"]
    .every(name => Number.isInteger(limits[name]) && limits[name] > 0 && limits[name] <= 2147483647) ||
      limits.responseBytes > 1048576 || limits.headerBytes > 65536 || limits.jwksMaxKeys > 256 ||
      limits.jwksCooldownMs > limits.jwksCacheMs) throw failure();
  return Object.freeze({ issuer: input.issuer, jwksUrl: input.jwksUrl, publishableKey: input.publishableKey,
    host: `${input.projectRef}.supabase.co`, budgets: Object.freeze({ ...limits }) });
}

function nativeTransport(config) {
  return (url, options) => new Promise((resolve, reject) => {
    let request;
    let response;
    let settled = false;
    let size = 0;
    const buffer = Buffer.alloc(config.budgets.responseBytes);
    const finish = result => {
      if (settled) return;
      settled = true;
      options.signal.removeEventListener("abort", abort);
      buffer.fill(0);
      if (result) resolve(result);
      else { response?.destroy(); request?.destroy(); reject(failure()); }
    };
    const abort = () => finish();
    if (options.signal.aborted) { finish(); return; }
    options.signal.addEventListener("abort", abort, { once: true });
    try {
      request = https.request({ protocol: "https:", hostname: config.host, port: 443, servername: config.host,
        path: new URL(url).pathname + new URL(url).search, method: options.method, headers: options.headers,
        agent: false, rejectUnauthorized: true, checkServerIdentity, ca: rootCertificates, minVersion: "TLSv1.2",
        maxHeaderSize: config.budgets.headerBytes, signal: options.signal }, incoming => {
        response = incoming;
        if (settled || options.signal.aborted) { incoming.destroy(); return; }
        incoming.on("error", abort);
        incoming.on("aborted", abort);
        if (!Number.isInteger(incoming.statusCode) || incoming.statusCode < 200 || incoming.statusCode > 599 ||
            incoming.statusCode >= 300 && incoming.statusCode < 400 ||
            incoming.headers["content-encoding"] && incoming.headers["content-encoding"] !== "identity") { finish(); return; }
        incoming.on("data", chunk => {
          if (settled) return;
          if (!Buffer.isBuffer(chunk) || chunk.length > buffer.length - size) { finish(); return; }
          buffer.set(chunk, size); size += chunk.length;
        });
        incoming.once("end", () => {
          if (settled) return;
          try {
            const empty = [204, 205].includes(incoming.statusCode);
            if (empty && size) { finish(); return; }
            const headers = {};
            for (const name of ["content-type", "content-length", "content-encoding"]) {
              if (typeof incoming.headers[name] === "string") headers[name] = incoming.headers[name];
            }
            finish(new Response(empty ? null : buffer.subarray(0, size), { status: incoming.statusCode, headers }));
          } catch { finish(); }
        });
      });
      request.on("error", abort);
      request.end();
    } catch { finish(); }
  });
}

export function createSupabaseProvider(input, { transport } = {}) {
  const config = configuration(input);
  const send = transport ?? nativeTransport(config);
  if (typeof send !== "function") throw failure();
  const { budgets } = config;
  let cached;
  let fetching;
  let lastFetch = -Infinity;

  const bounded = async (action, signal) => {
    if (signal !== undefined && !(signal instanceof AbortSignal)) throw failure();
    const controller = new AbortController();
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
    const endsAt = performance.now() + budgets.requestMs;
    let abort;
    const stopped = new Promise((resolve, reject) => {
      abort = () => reject(failure());
      combined.addEventListener("abort", abort, { once: true });
    });
    const timer = setTimeout(() => controller.abort(), budgets.requestMs);
    try {
      if (combined.aborted) throw failure();
      const result = await Promise.race([Promise.resolve().then(() => {
        if (combined.aborted) throw failure();
        return action(combined, endsAt);
      }), stopped]);
      if (combined.aborted || performance.now() >= endsAt) throw failure();
      return result;
    } catch (error) {
      if (!combined.aborted && error instanceof RepositoryError && error.code === "INVALID_CREDENTIAL") throw failure("INVALID_CREDENTIAL");
      throw failure();
    } finally {
      clearTimeout(timer); combined.removeEventListener("abort", abort); controller.abort();
    }
  };
  const request = async (url, method, token, signal, endsAt) => {
    if (signal.aborted) throw failure();
    const response = await send(url, { method, redirect: "error", cache: "no-store", signal,
      headers: { apikey: config.publishableKey, Accept: "application/json", "Cache-Control": "no-store",
        ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    if (signal.aborted || performance.now() >= endsAt) { void response?.body?.cancel().catch(() => {}); throw failure(); }
    if (!(response instanceof Response) || response.redirected || response.url && response.url !== url ||
        response.status < 200 || response.status >= 300 && response.status < 400) {
      void response?.body?.cancel().catch(() => {}); throw failure();
    }
    const encoding = response.headers.get("content-encoding");
    const length = response.headers.get("content-length");
    if (encoding && encoding !== "identity" || length !== null &&
        (!/^[0-9]+$/.test(length) || !integer(Number(length)) || Number(length) > budgets.responseBytes)) {
      void response.body?.cancel().catch(() => {}); throw failure();
    }
    if ([...response.headers].reduce((size, [name, value]) => size + Buffer.byteLength(name) + Buffer.byteLength(value) + 4, 0) > budgets.headerBytes) {
      void response.body?.cancel().catch(() => {}); throw failure();
    }
    const reader = response.body?.getReader();
    const chunks = [];
    let size = 0;
    const abort = () => { void reader?.cancel().catch(() => {}); };
    signal.addEventListener("abort", abort, { once: true });
    try {
      if (reader) for (;;) {
        if (signal.aborted || performance.now() >= endsAt) throw failure();
        const result = await reader.read();
        if (signal.aborted || performance.now() >= endsAt) throw failure();
        if (result.done) break;
        if (!(result.value instanceof Uint8Array) || result.value.byteLength > budgets.responseBytes - size) throw failure();
        size += result.value.byteLength; chunks.push(result.value);
      }
      if (length !== null && Number(length) !== size) throw failure();
      if (response.status === 204) {
        if (size) throw failure();
        return { status: 204, data: null };
      }
      if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) throw failure();
      const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, size)));
      if (!data || typeof data !== "object" || Array.isArray(data) || signal.aborted || performance.now() >= endsAt) throw failure();
      return { status: response.status, data };
    } finally {
      signal.removeEventListener("abort", abort);
      void reader?.cancel().catch(() => {});
    }
  };
  const header = token => {
    if (typeof token !== "string" || token.length > 16384 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) invalid();
    let result;
    try { result = decodeProtectedHeader(token); } catch { invalid(); }
    if (result.alg !== "ES256" || typeof result.kid !== "string" || !result.kid || result.kid.length > 256 ||
        ["jku", "x5u", "jwk", "x5c"].some(name => Object.hasOwn(result, name))) invalid();
    return result;
  };
  const keys = async (kid, signal, endsAt) => {
    const fresh = cached && performance.now() - cached.at < budgets.jwksCacheMs;
    if (fresh && cached.kids.has(kid)) return cached.resolve;
    if (!fetching && performance.now() - lastFetch < budgets.jwksCooldownMs) {
      if (fresh) return cached.resolve;
      throw failure();
    }
    if (!fetching) {
      lastFetch = performance.now();
      fetching = (async () => {
        const response = await request(config.jwksUrl, "GET", null, signal, endsAt);
        const values = response.data?.keys;
        if (response.status !== 200 || !Array.isArray(values) || !values.length || values.length > budgets.jwksMaxKeys) throw failure();
        const kids = new Set();
        for (const value of values) {
          if (!value || value.kty !== "EC" || value.crv !== "P-256" || value.alg !== "ES256" ||
              value.use !== undefined && value.use !== "sig" || Object.hasOwn(value, "d") ||
              value.ext !== undefined && typeof value.ext !== "boolean" ||
              typeof value.kid !== "string" || !value.kid || value.kid.length > 256 || kids.has(value.kid) ||
              !/^[A-Za-z0-9_-]{43}$/.test(value.x ?? "") || !/^[A-Za-z0-9_-]{43}$/.test(value.y ?? "") ||
              value.key_ops !== undefined && (!Array.isArray(value.key_ops) || value.key_ops.length !== 1 || value.key_ops[0] !== "verify")) throw failure();
          kids.add(value.kid);
        }
        if (signal.aborted || performance.now() >= endsAt) throw failure();
        cached = { at: performance.now(), kids, resolve: createLocalJWKSet({ keys: values }) };
        return cached.resolve;
      })();
    }
    const pending = fetching;
    try { return await pending; }
    finally { if (fetching === pending) fetching = undefined; }
  };
  const verify = async (token, { nowMs, issuer, signal } = {}) => {
    const protectedHeader = header(token);
    if (issuer !== config.issuer || !integer(nowMs) || nowMs > 8640000000000000) throw failure();
    return bounded(async (currentSignal, endsAt) => {
      const resolve = await keys(protectedHeader.kid, currentSignal, endsAt);
      let claims;
      try {
        ({ payload: claims } = await jwtVerify(token, resolve, { algorithms: ["ES256"], issuer: config.issuer,
          audience: "authenticated", clockTolerance: 0, currentDate: new Date(nowMs),
          requiredClaims: ["sub", "session_id", "iat", "exp", "role", "aal", "is_anonymous", "imulab_session_started_ms"] }));
      } catch (error) { if (invalidJoseCodes.has(error?.code)) invalid(); throw failure(); }
      if (!uuid(claims.sub) || !uuid(claims.session_id) || claims.aud !== "authenticated" || claims.role !== "authenticated" ||
          claims.is_anonymous !== false || !["aal1", "aal2"].includes(claims.aal) || !integer(claims.iat) || !integer(claims.exp) ||
          !integer(claims.iat * 1000) || !integer(claims.exp * 1000) || claims.exp * 1000 > 8640000000000000 ||
          claims.exp <= claims.iat || claims.exp - claims.iat > 900 || claims.iat * 1000 - nowMs > 30000 || nowMs >= claims.exp * 1000 ||
          !integer(claims.imulab_session_started_ms) || claims.imulab_session_started_ms > nowMs ||
          claims.nbf !== undefined && (!integer(claims.nbf) || !integer(claims.nbf * 1000) || nowMs < claims.nbf * 1000)) invalid();
      return Object.freeze({ iss: claims.iss, aud: claims.aud, sub: claims.sub, session_id: claims.session_id,
        iat: claims.iat, exp: claims.exp, role: claims.role, aal: claims.aal, is_anonymous: claims.is_anonymous,
        imulab_session_started_ms: claims.imulab_session_started_ms, ...(claims.nbf === undefined ? {} : { nbf: claims.nbf }) });
    }, signal);
  };
  const knownInvalid = response => [400, 401, 403, 422].includes(response.status) ? credentialErrorCode(response.data, response.status) : null;
  const check = async (token, { signal } = {}) => {
    header(token);
    return bounded(async (currentSignal, endsAt) => {
      const response = await request(`${config.issuer}/user`, "GET", token, currentSignal, endsAt);
      if (knownInvalid(response)) return Object.freeze({ status: "invalid" });
      if (response.status !== 200 || !uuid(response.data.id) || typeof response.data.is_anonymous !== "boolean") throw failure();
      if (response.data.is_anonymous) return Object.freeze({ status: "invalid" });
      if (response.data.banned_until !== undefined && response.data.banned_until !== null && response.data.banned_until !== "") throw failure();
      return Object.freeze({ status: "valid", subject: response.data.id });
    }, signal);
  };
  const signOut = async (token, { signal } = {}) => {
    header(token);
    return bounded(async (currentSignal, endsAt) => {
      const response = await request(`${config.issuer}/logout?scope=local`, "POST", token, currentSignal, endsAt);
      const code = knownInvalid(response);
      if (response.status === 204 || code === "session_not_found") return Object.freeze({ status: "succeeded" });
      if (code) invalid();
      throw failure();
    }, signal);
  };
  return Object.freeze({ verify, provider: Object.freeze({ check, signOut }) });
}
