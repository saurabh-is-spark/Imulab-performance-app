import https from "node:https";
import { checkServerIdentity, rootCertificates } from "node:tls";
import { performance } from "node:perf_hooks";
import { decodeProtectedHeader } from "jose";
import { createSupabaseProvider } from "../../../../src/auth/supabaseProvider.mjs";
import { verifyProbeJwt } from "../../platform-e1/probe.mjs";
import { providerLogin } from "../application-managed/dispatch.mjs";
import { workCancellation } from "../application-managed/execute.mjs";
import { fixed, configuration, caps, uuid, fail, reason } from "./policy.mjs";

const sequence = Object.freeze(["POST /auth/v1/token?grant_type=password", "GET /auth/v1/.well-known/jwks.json",
  "GET /auth/v1/user", "POST /auth/v1/logout?scope=global", "GET /auth/v1/user"]);

export function guard(signal, expiresAtMs, now = () => performance.now()) {
  const deadline = now() + caps.workMs; const original = https.request;
  let calls = 0;
  const live = () => { if (signal.aborted || now() >= deadline || Date.now() >= expiresAtMs) fail("DEADLINE"); };
  const request = function (options, callback) {
    live();
    if (calls >= caps.https || !options || `${options.method} ${options.path}` !== sequence[calls] ||
        options.protocol !== "https:" || options.hostname !== `${fixed.projectRef}.supabase.co` || options.servername !== options.hostname ||
        options.port !== 443 || options.agent !== false || options.rejectUnauthorized !== true || options.minVersion !== "TLSv1.2") fail("DISPATCH_REFUSED");
    calls += 1;
    return original.call(this, options, callback);
  };
  https.request = request;
  return { live, calls: () => calls, restore() { if (https.request !== request) fail("DISPATCH_REFUSED"); https.request = original; } };
}

async function request(path, token, signal) {
  const config = configuration();
  return new Promise((resolve, reject) => {
    const buffer = Buffer.alloc(65536); let size = 0; let outgoing; let incoming; let finished = false;
    const finish = (error, result) => {
      if (finished) return;
      finished = true; buffer.fill(0);
      if (error) { incoming?.destroy(); outgoing?.destroy(); reject(error); } else resolve(result);
    };
    const unavailable = () => finish(Object.assign(new Error("Recovery provider unavailable."), { recoveryCode: "PROVIDER_UNCERTAIN" }));
    try {
      outgoing = https.request({ protocol: "https:", hostname: `${fixed.projectRef}.supabase.co`, servername: `${fixed.projectRef}.supabase.co`, port: 443,
        path, method: token ? "POST" : "GET", agent: false, rejectUnauthorized: true, checkServerIdentity, ca: rootCertificates,
        minVersion: "TLSv1.2", maxHeaderSize: 16384, signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
        headers: { apikey: config.publishableKey, Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, response => {
        incoming = response;
        incoming.on("error", unavailable); incoming.on("aborted", unavailable);
        if (incoming.statusCode !== (token ? 204 : 200) || incoming.headers["content-encoding"] && incoming.headers["content-encoding"] !== "identity") { unavailable(); return; }
        const length = incoming.headers["content-length"];
        if (length !== undefined && (!/^[0-9]+$/.test(length) || Number(length) > buffer.length)) { unavailable(); return; }
        incoming.on("data", chunk => {
          if (finished) return;
          if (!Buffer.isBuffer(chunk) || chunk.length > buffer.length - size) { unavailable(); return; }
          buffer.set(chunk, size); size += chunk.length;
        });
        incoming.once("end", () => {
          if (finished) return;
          try {
            if (length !== undefined && Number(length) !== size || token && size !== 0) fail("PROVIDER_UNCERTAIN");
            if (!token && !/^application\/json(?:\s*;|$)/i.test(incoming.headers["content-type"] ?? "")) fail("PROVIDER_UNCERTAIN");
            const result = token ? null : JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size)));
            finish(null, result);
          } catch { unavailable(); }
        });
      });
      outgoing.on("error", unavailable); outgoing.end();
    } catch { unavailable(); }
  });
}

export function verifyRecoveryToken(token, jwks, nowMs = Date.now()) {
  try {
    const header = decodeProtectedHeader(token);
    if (!header.kid || ["jku", "x5u", "jwk", "x5c", "crit", "b64"].some(key => Object.hasOwn(header, key)) ||
        !Array.isArray(jwks?.keys) || !jwks.keys.length || jwks.keys.length > 16 ||
        new Set(jwks.keys.map(key => key?.kid)).size !== jwks.keys.length ||
        jwks.keys.some(key => !key || key.kty !== "EC" || key.crv !== "P-256" || key.alg !== "ES256" ||
          key.use !== undefined && key.use !== "sig" || Object.hasOwn(key, "d") ||
          key.ext !== undefined && typeof key.ext !== "boolean" ||
          typeof key.kid !== "string" || !key.kid || key.kid.length > 128 || !/^[A-Za-z0-9_-]{43}$/.test(key.x ?? "") || !/^[A-Za-z0-9_-]{43}$/.test(key.y ?? "") ||
          key.key_ops !== undefined && (!Array.isArray(key.key_ops) || key.key_ops.length !== 1 || key.key_ops[0] !== "verify"))) fail("INVALID_CREDENTIAL");
    const claims = verifyProbeJwt(token, jwks, fixed.externalSubject, fixed.issuer, nowMs);
    if (!uuid(claims.session_id) || claims.iat < 0 || !Number.isSafeInteger(claims.iat * 1000) ||
        !Number.isSafeInteger(claims.exp * 1000) || !Number.isSafeInteger(nowMs) || nowMs < 0) fail("INVALID_CREDENTIAL");
    return { sessionId: claims.session_id, expiresAtMs: claims.exp * 1000 };
  } catch { fail("INVALID_CREDENTIAL"); }
}

export async function recover(password, expiresAtMs) {
  const cancellation = workCancellation();
  const signal = AbortSignal.any([cancellation.signal, AbortSignal.timeout(caps.workMs)]);
  const budget = guard(signal, expiresAtMs);
  let token;
  const report = { schemaVersion: "core-application-recovery-result-v1", status: "FAILED_RECONCILE", phase: "LOGIN", reason: null,
    dispatches: 0, signatureVerified: false, onlineSubjectVerified: false, globalLogoutAcknowledged: false, formerCredentialDenied: false,
    providerSessionsAbsent: "INDEPENDENT_INVENTORY_REQUIRED", cryptographicJwtExpiry: "UNCHANGED", primaryFailurePreserved: true };
  try {
    const config = configuration();
    if (typeof password !== "string" || password.length < 12 || password.length > 1024) fail("INVALID_CREDENTIAL");
    token = await providerLogin(config, password, signal); password = undefined;
    budget.live(); report.phase = "SIGNATURE";
    const jwks = await request("/auth/v1/.well-known/jwks.json", null, signal);
    verifyRecoveryToken(token, jwks); report.signatureVerified = true;
    budget.live(); report.phase = "SUBJECT";
    const provider = createSupabaseProvider({ projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`,
      publishableKey: config.publishableKey, budgets: config.providerBudgets }).provider;
    const online = await provider.check(token, { signal });
    if (online.status !== "valid" || online.subject !== fixed.externalSubject) fail("INVALID_CREDENTIAL");
    report.onlineSubjectVerified = true;
    budget.live(); report.phase = "GLOBAL_LOGOUT";
    await request("/auth/v1/logout?scope=global", token, signal); report.globalLogoutAcknowledged = true;
    budget.live(); report.phase = "DENIAL";
    if ((await provider.check(token, { signal })).status !== "invalid") fail("PROVIDER_UNCERTAIN");
    budget.live(); report.formerCredentialDenied = true; report.phase = "COMPLETE"; report.status = "SIGNOUT_OBSERVED_PENDING_INVENTORY";
  } catch (error) { report.reason = reason(error); }
  finally { report.dispatches = budget.calls(); token = password = undefined; budget.restore(); cancellation.dispose(); }
  return report;
}
