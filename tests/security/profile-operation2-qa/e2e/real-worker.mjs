// Runs the real worker.mjs, including its own main lines, against disposable PostgreSQL. Only these are substituted, through e2e/hooks.mjs and a stub for https.request:
// database host and TLS (binding-policy), source inspection (policy), the provider. No network. checkHost stays real, so this process runs with a clean environment like the worker.
import https from "node:https";
import { randomUUID, generateKeyPairSync, createSign } from "node:crypto";
import { EventEmitter } from "node:events";
import { register } from "node:module";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

const config = JSON.parse(process.env.QA_CONFIG);
delete process.env.QA_CONFIG;
globalThis.__QA = { directory: config.directory, source: config.source };
register("./hooks.mjs", import.meta.url);

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = { ...publicKey.export({ format: "jwk" }), alg: "ES256", kid: "qa-kid", use: "sig" };
const b64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = claims => {
  const head = `${b64({ alg: "ES256", kid: jwk.kid, typ: "JWT" })}.${b64(claims)}`;
  return `${head}.${createSign("sha256").update(head).sign({ key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
};
const subjects = { "e1-athlete-a-20261010-v2@imulab.invalid": "d9cba130-64e3-4a90-87c1-70a362e0b3d6", "e1-athlete-b-20261010-v2@imulab.invalid": "df80f9df-efc7-4500-99af-b558ce200f65" };
const issuer = "https://rmypuzdijophgopiyixy.supabase.co/auth/v1";
const signedOut = new Set();
const subjectOf = token => JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub;
const respond = (key, options, body) => {
  if (key === "POST /auth/v1/token?grant_type=password") {
    const sub = subjects[JSON.parse(body).email]; const now = Date.now(); const seconds = Math.floor(now / 1000);
    return { status: 200, body: { access_token: sign({ iss: issuer, aud: "authenticated", sub, session_id: randomUUID(), iat: seconds, exp: seconds + 900, role: "authenticated", aal: "aal1", is_anonymous: false, imulab_session_started_ms: now - 1000 }), user: { id: sub } } };
  }
  if (key === "GET /auth/v1/.well-known/jwks.json") return { status: 200, body: { keys: [jwk] } };
  const token = options.headers.Authorization?.slice(7);
  if (key === "GET /auth/v1/user") return signedOut.has(token) ? { status: 403, body: { code: 403, error_code: "session_not_found" } } : { status: 200, body: { id: subjectOf(token), is_anonymous: false } };
  if (key === "POST /auth/v1/logout?scope=local") { signedOut.add(token); return { status: 204, body: null }; }
  throw new Error(`Unexpected ${key}`);
};
https.request = (options, callback) => {
  const outgoing = new EventEmitter(); outgoing.destroy = () => {};
  outgoing.end = (body, done) => {
    const text = Buffer.isBuffer(body) ? body.toString() : undefined; // providerLogin zeroes its buffer in the callback.
    if (typeof done === "function") done();
    setTimeout(() => {
      const reply = respond(`${options.method} ${options.path}`, options, text);
      const incoming = Readable.from(reply.body === null ? [] : [Buffer.from(JSON.stringify(reply.body))]);
      incoming.statusCode = reply.status; incoming.headers = reply.body === null ? {} : { "content-type": "application/json" };
      callback(incoming);
    }, config.providerMs ?? 0);
  };
  return outgoing;
};

const worker = fileURLToPath(new URL("../../../../imulab-backend/test/core/sessions/profile-operation2/worker.mjs", import.meta.url));
if (config.debug) {
  const { worker: run } = await import(worker);
  try { await run(); process.stderr.write("WORKER_OK\n"); process.exit(0); } catch (error) { process.stderr.write(`WORKER_ERROR ${error.stack} ${error.packageCode ?? error.bindingCode ?? error.operatorCode ?? ""}\n`); process.exit(2); }
}
process.argv[1] = worker; // so the real main lines at the end of worker.mjs run.
await import(worker);
