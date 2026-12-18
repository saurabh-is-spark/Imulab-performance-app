import https from "node:https";
import { performance } from "node:perf_hooks";
import { caps, fixed, fail, email } from "./policy.mjs";

export function dispatchBudget(now = () => performance.now(), milliseconds = caps.workMs) {
  const counts = { https: 0, login: 0, jwks: 0, user: 0, logout: 0, sql: 0, connections: 0, http: 0 };
  let deadline = now() + milliseconds;
  let cleanup = false;
  return Object.freeze({
    take(kind) {
      if (now() >= deadline) fail("DEADLINE");
      if (!Object.hasOwn(counts, kind) || counts[kind] >= caps[kind] ||
          cleanup && !["logout", "user", "sql", "connections", "http"].includes(kind)) fail("BUDGET_EXHAUSTED");
      if (["login", "jwks", "user", "logout"].includes(kind)) {
        if (counts.https >= caps.https) fail("BUDGET_EXHAUSTED");
        counts.https += 1;
      }
      counts[kind] += 1;
    },
    cleanup() { if (cleanup) fail("BUDGET_EXHAUSTED"); cleanup = true; deadline = now() + caps.cleanupMs; },
    snapshot: () => ({ ...counts }),
  });
}

export function requestKind(options) {
  if (!options || options.hostname !== `${fixed.projectRef}.supabase.co` || options.protocol !== "https:" ||
      options.port !== 443 || options.servername !== options.hostname || options.rejectUnauthorized !== true || options.agent !== false) fail("TARGET_MISMATCH");
  const key = `${options.method} ${options.path}`;
  const allowed = { "POST /auth/v1/token?grant_type=password": "login", "GET /auth/v1/.well-known/jwks.json": "jwks",
    "GET /auth/v1/user": "user", "POST /auth/v1/logout?scope=local": "logout" };
  if (!Object.hasOwn(allowed, key)) fail("TARGET_MISMATCH");
  return allowed[key];
}

export function guardHttps(budget) {
  const original = https.request;
  const guarded = function (options, callback) { budget.take(requestKind(options)); return original.call(this, options, callback); };
  https.request = guarded;
  return () => { if (https.request !== guarded) fail("TARGET_MISMATCH"); https.request = original; };
}

export function providerLogin(configuration, password, signal) {
  return new Promise((resolve, reject) => {
    const body = Buffer.from(JSON.stringify({ email, password }));
    const chunks = []; let size = 0; let request; let finished = false;
    const finish = (error, token) => {
      if (finished) return;
      finished = true; body.fill(0); chunks.forEach(chunk => chunk.fill(0));
      if (error) { request?.destroy(); reject(error); } else resolve(token);
    };
    try {
      request = https.request({ protocol: "https:", hostname: `${fixed.projectRef}.supabase.co`, servername: `${fixed.projectRef}.supabase.co`,
      port: 443, path: "/auth/v1/token?grant_type=password", method: "POST", agent: false, rejectUnauthorized: true,
      minVersion: "TLSv1.2", signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]), maxHeaderSize: 16384,
      headers: { apikey: configuration.publishableKey, "Content-Type": "application/json", "Content-Length": body.length } }, response => {
      response.on("error", error => finish(error));
      response.on("aborted", () => finish(new Error("Login unavailable")));
      response.on("data", chunk => {
        if (finished) { chunk.fill(0); return; }
        size += chunk.length;
        if (size > 65536) { chunk.fill(0); response.destroy(); finish(new Error("Login unavailable")); }
        else chunks.push(chunk);
      });
      response.on("end", () => {
        if (finished) return;
        const payload = Buffer.concat(chunks);
        try {
          if (response.statusCode !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.headers["content-type"] ?? "") ||
              response.headers["content-encoding"] && response.headers["content-encoding"] !== "identity") fail("PROOF_FAILED");
          const reply = JSON.parse(payload.toString("utf8"));
          if (typeof reply.access_token !== "string" || !reply.access_token.length || reply.access_token.length > 16384 ||
              reply.user?.id !== fixed.externalSubject) fail("PROOF_FAILED");
          finish(null, reply.access_token);
        } catch (error) { finish(error); }
        finally { payload.fill(0); }
      });
    });
      request.on("error", error => finish(error)); request.end(body, () => body.fill(0));
    } catch (error) { finish(error); }
  });
}
