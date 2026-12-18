import { createHash, X509Certificate } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export const root = fileURLToPath(new URL("../../../../../", import.meta.url));
export const toolRoot = "/private/tmp/imulab-boundary-tools-20261010";
export const requireTools = createRequire(`${toolRoot}/package.json`);
export const hash = value => createHash("sha256").update(value).digest("hex");
export const fixed = Object.freeze({ projectRef: "rmypuzdijophgopiyixy", environment: "staging", database: "postgres", port: 5432,
  connectionMode: "direct", host: "db.rmypuzdijophgopiyixy.supabase.co", issuer: "https://rmypuzdijophgopiyixy.supabase.co/auth/v1",
  hookBodySha256: "52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046",
  runtimeRole: "imulab_session_runtime", operatorRole: "imulab_identity_operator",
  subjectId: "e1-app-client-a-v1", externalSubject: "d9cba130-64e3-4a90-87c1-70a362e0b3d6",
  installedDigest: "7248fa89942d082c04df64c57ee59d05e5ef47784077ccb292658791dc76a06b" });
export const budgets = Object.freeze({ requestMs: 15000, poolMs: 5000, sqlMs: 3000, authMs: 5000 });
export const providerBudgets = Object.freeze({ requestMs: 4000, responseBytes: 65536, headerBytes: 16384,
  jwksCacheMs: 60000, jwksCooldownMs: 1000, jwksMaxKeys: 16 });
export const cleanEnvironment = Object.freeze({ PATH: "/usr/bin:/bin" });
export const caSha256 = "700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7";
export const uuid = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
export const exact = (value, keys) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).sort().join(",") === [...keys].sort().join(",");
export const stop = code => { throw Object.assign(new Error("Application binding stopped safely."), { bindingCode: code }); };
const codes = new Set(["APPROVAL_INVALID", "APPROVAL_EXPIRED", "SOURCE_MISMATCH", "HOST_REQUIRED", "INPUT_CANCELLED",
  "OWNER_UNAVAILABLE", "TARGET_MISMATCH", "TARGET_OCCUPIED", "COMMIT_OUTCOME_UNKNOWN", "PROOF_FAILED", "CHILD_FAILED",
  "DEADLINE", "CLEANUP_REQUIRED", "LEDGER_FAILED", "ARGUMENTS_REQUIRED", "CONNECTION_FAILED"]);
export const safeCode = error => codes.has(error?.bindingCode) ? error.bindingCode : "PROOF_FAILED";
export const applicationName = approval => `imulab-bind-${approval.runId}`;
export const retainedContinuation = Object.freeze({
  previousRunId: "da5ba51b-315b-48d6-8832-681c31b60c2a",
  previousApprovalSha256: "50c6ffe0b620226fd02ed7fbebdca0ef6c63125124bfdaaa35d922f3883bf7a0",
  followupSha256: "83a5c63ad39004fc4c63364a307ebffcd1ba0e4f8ced8adbb73a03f39fabe94c",
  approvalId: "b872dc81-b0a9-4bfb-8dda-25a6db144882",
  approvedBy: "user:2026-10-11:core05-application-connection",
  approvedAt: "2026-10-11T13:40:28.361907+00:00",
});

export function validateContinuation(approval) {
  const continuation = approval.continuation;
  if (!exact(continuation, Object.keys(retainedContinuation)) ||
      Object.keys(retainedContinuation).some(key => continuation[key] !== retainedContinuation[key]) ||
      approval.runId === retainedContinuation.previousRunId || approval.mapping.requestId === retainedContinuation.previousRunId ||
      approval.mapping.approvalId !== retainedContinuation.approvalId || approval.mapping.approvedBy !== retainedContinuation.approvedBy) stop("APPROVAL_INVALID");
}

function digestTree(directory) {
  const entries = [];
  const visit = (location, relative = "") => {
    for (const name of readdirSync(location).sort()) {
      const full = join(location, name); const label = `${relative}/${name}`; const stat = lstatSync(full);
      if (stat.isSymbolicLink()) stop("SOURCE_MISMATCH");
      if (stat.isDirectory()) visit(full, label);
      else if (stat.isFile()) entries.push([label, hash(readFileSync(full))]);
      else stop("SOURCE_MISMATCH");
    }
  };
  visit(directory);
  return hash(JSON.stringify(entries));
}

export function inspectBindingSource() {
  const git = args => execFileSync("/usr/bin/git", ["-C", root, ...args], { encoding: "utf8", env: cleanEnvironment, timeout: 5000, stdio: ["ignore", "pipe", "ignore"] }).trim();
  if (git(["status", "--porcelain"])) stop("SOURCE_MISMATCH");
  const paths = ["imulab-backend/src", "imulab-backend/test/core/platform-e1", "imulab-backend/test/core/sessions/application-install", "tests/security/platform-e1"];
  const files = paths.map(path => [path, digestTree(join(root, path))]);
  files.push(["package-lock", hash(readFileSync(join(root, "imulab-backend/package-lock.json")))]);
  const packages = ["pg", "pg-cloudflare", "pg-connection-string", "pg-int8", "pg-pool", "pg-protocol", "pg-types", "pgpass",
    "postgres-array", "postgres-bytea", "postgres-date", "postgres-interval", "split2", "xtend"];
  if (requireTools("pg/package.json").version !== "8.23.0") stop("SOURCE_MISMATCH");
  const dependencies = packages.map(name => [name, digestTree(`${toolRoot}/node_modules/${name}`)]);
  dependencies.push(["jose", digestTree(join(root, "imulab-backend/node_modules/jose"))]);
  return { commit: git(["rev-parse", "HEAD"]), filesSha256: hash(JSON.stringify(files)), dependenciesSha256: hash(JSON.stringify(dependencies)),
    nodeSha256: hash(readFileSync(process.execPath)), nodeVersion: process.version };
}

export function validateApproval(text, expectedHash, source, now = Date.now()) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 49152 || !/^[a-f0-9]{64}$/.test(expectedHash) || hash(text) !== expectedHash) stop("APPROVAL_INVALID");
  let approval; try { approval = JSON.parse(text); } catch { stop("APPROVAL_INVALID"); }
  const continuing = approval?.schemaVersion === "core-application-binding-direct-approval-v2";
  if (!exact(approval, ["schemaVersion", "scope", "runId", "issuedAtMs", "expiresAtMs", "source", "configuration", "mapping", "acknowledgements", ...(continuing ? ["continuation"] : [])]) ||
      !["core-application-binding-direct-approval-v1", "core-application-binding-direct-approval-v2"].includes(approval.schemaVersion) ||
      approval.scope !== "TEMPORARY_STAGING_DB_BOOTSTRAP_ONLY" || !uuid(approval.runId)) stop("APPROVAL_INVALID");
  if (!Number.isSafeInteger(approval.issuedAtMs) || !Number.isSafeInteger(approval.expiresAtMs) ||
      approval.issuedAtMs > now || approval.expiresAtMs - approval.issuedAtMs > 900000 || approval.expiresAtMs <= now + 120000) stop("APPROVAL_EXPIRED");
  if (!exact(approval.source, Object.keys(source)) || Object.keys(source).some(key => approval.source[key] !== source[key])) stop("SOURCE_MISMATCH");
  const config = approval.configuration;
  if (!exact(config, ["fixed", "budgets", "providerBudgets", "caPem", "caSha256", "publishableKey"]) ||
      JSON.stringify(config.fixed) !== JSON.stringify(fixed) || JSON.stringify(config.budgets) !== JSON.stringify(budgets) ||
      JSON.stringify(config.providerBudgets) !== JSON.stringify(providerBudgets) || typeof config.caPem !== "string" || config.caPem.length > 16384 ||
      config.caSha256 !== caSha256 || hash(config.caPem) !== caSha256 || !/^sb_publishable_[A-Za-z0-9_-]{8,512}$/.test(config.publishableKey)) stop("APPROVAL_INVALID");
  try {
    const certificate = new X509Certificate(config.caPem);
    if (!certificate.ca || Date.parse(certificate.validFrom) > now || Date.parse(certificate.validTo) <= approval.expiresAtMs ||
        (config.caPem.match(/-----BEGIN CERTIFICATE-----/g) ?? []).length !== 1) stop("APPROVAL_INVALID");
  } catch { stop("APPROVAL_INVALID"); }
  const mapping = approval.mapping;
  if (!exact(mapping, ["approvalId", "requestId", "approvedBy", "subjectId", "externalSubject", "clientId", "partnerId", "role"]) ||
      !uuid(mapping.approvalId) || !uuid(mapping.requestId) || new Set([mapping.approvalId, mapping.requestId, approval.runId]).size !== 3 ||
      typeof mapping.approvedBy !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(mapping.approvedBy) || mapping.subjectId !== fixed.subjectId ||
      mapping.externalSubject !== fixed.externalSubject || mapping.clientId !== fixed.subjectId || mapping.partnerId !== null || mapping.role !== "client") stop("APPROVAL_INVALID");
  const acknowledgements = approval.acknowledgements;
  if (!exact(acknowledgements, ["providerLoggingUnverified", "retainSyntheticHistory", "temporaryLogin", "terminateRunOwnedSessions"]) ||
      Object.values(acknowledgements).some(value => value !== true)) stop("APPROVAL_INVALID");
  if (continuing) validateContinuation(approval);
  return approval;
}

export function sourceFor(approval) {
  return { mode: "managed", host: fixed.host, port: fixed.port, database: fixed.database, environment: fixed.environment,
    projectRef: fixed.projectRef, issuer: fixed.issuer, hookBodySha256: fixed.hookBodySha256, ca: approval.configuration.caPem };
}

export function poolOptions(approval, role, password) {
  if (!["postgres", fixed.runtimeRole, fixed.operatorRole].includes(role) || typeof password !== "string" || !password || password.length > 8192) stop("APPROVAL_INVALID");
  return { host: fixed.host, port: fixed.port, database: fixed.database, user: role, password,
    application_name: applicationName(approval), max: 1, connectionTimeoutMillis: 5000, idleTimeoutMillis: 5000,
    query_timeout: 3000, ssl: { ca: approval.configuration.caPem, rejectUnauthorized: true, minVersion: "TLSv1.2" } };
}

export function verifySocket(client, approval, role) {
  const parameters = client.connectionParameters; const socket = client.connection?.stream;
  if (parameters?.host !== fixed.host || parameters.port !== fixed.port || parameters.database !== fixed.database ||
      parameters.user !== role || parameters.ssl?.ca !== approval.configuration.caPem ||
      parameters.ssl.rejectUnauthorized !== true || socket?.encrypted !== true || socket.authorized !== true ||
      !["TLSv1.2", "TLSv1.3"].includes(socket.getProtocol?.())) stop("TARGET_MISMATCH");
}
