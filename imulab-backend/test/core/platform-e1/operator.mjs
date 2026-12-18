import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { prepareInventoryObserver } from "./approval-ledger.mjs";
import { manifest, runE1Probe } from "./probe.mjs";
import { acceptedBase, isDigest, prepareOperator, runtimeFiles, sha256, stop } from "./operator-policy.mjs";
import { readPrivateInput } from "./private-input.mjs";
import { createManagedTransport } from "./managed-transport.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
export const safeCodes = new Set(["ARGUMENTS_REQUIRED", "UNSAFE_RUNTIME", "SOURCE_NOT_COMMITTED", "SOURCE_BASE_MISMATCH", "SOURCE_BINDING_MISMATCH",
  "PRIVATE_DESCRIPTOR_REQUIRED", "PRIVATE_PIPE_REQUIRED", "PRIVATE_INPUT_TIMEOUT", "PRIVATE_INPUT_INVALID", "PRIVATE_INPUT_TOO_LARGE",
  "APPROVAL_PIN_REQUIRED", "APPROVAL_BINDING_MISMATCH", "APPROVAL_INVALID", "APPROVAL_EXPIRED_OR_CLOCK_INVALID", "PROTECTED_BINDING_INVALID",
  "FIXTURE_ALLOWLIST_MISMATCH", "RECEIPTS_REQUIRED", "RECEIPT_BINDING_MISMATCH", "RECEIPT_INVALID", "PREFLIGHT_RECEIPT_REQUIRED",
  "NO_EMAIL_CANARY_RECEIPT_REQUIRED", "DEDICATED_INVENTORY_REQUIRED", "HOOK_VERIFICATION_RECEIPT_REQUIRED", "INVENTORY_OBSERVER_UNAVAILABLE"]);

export function inspectSource(privateDescriptor) {
  if (process.execArgv.length || ["NODE_OPTIONS", "NODE_DEBUG", "NODE_DEBUG_NATIVE", "NODE_TLS_REJECT_UNAUTHORIZED", "NODE_EXTRA_CA_CERTS",
    "SSL_CERT_FILE", "SSL_CERT_DIR", "SSLKEYLOGFILE", "NODE_V8_COVERAGE", "NODE_USE_ENV_PROXY", "OPENSSL_CONF", "OPENSSL_MODULES"]
    .some((name) => process.env[name])) stop("UNSAFE_RUNTIME");
  if (privateDescriptor !== undefined && (!Number.isInteger(privateDescriptor) || privateDescriptor < 3 || privateDescriptor > 1024)) stop("PRIVATE_DESCRIPTOR_REQUIRED");
  const gitStdio = ["ignore", "pipe", "pipe"];
  if (privateDescriptor !== undefined) while (gitStdio.length <= privateDescriptor) gitStdio.push("ignore");
  const git = (...args) => execFileSync("git", args, { cwd: root, timeout: 3000, maxBuffer: 4 * 1024 * 1024, stdio: gitStdio,
    env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_NO_REPLACE_OBJECTS: "1", GIT_OPTIONAL_LOCKS: "0" } });
  let sourceCommit;
  const files = {};
  try {
    sourceCommit = git("rev-parse", "HEAD").toString("utf8").trim();
    if (!/^[a-f0-9]{40}$/.test(sourceCommit)) stop("SOURCE_NOT_COMMITTED");
    try { git("merge-base", "--is-ancestor", acceptedBase, sourceCommit); } catch { stop("SOURCE_BASE_MISMATCH"); }
    for (const name of runtimeFiles) {
      const location = new URL(`../../../../${name}`, import.meta.url);
      if (!lstatSync(location).isFile()) stop("SOURCE_NOT_COMMITTED");
      files[name] = sha256(readFileSync(location));
      if (files[name] !== sha256(git("show", `${sourceCommit}:${name}`))) stop("SOURCE_NOT_COMMITTED");
    }
  } catch (error) { stop(safeCodes.has(error?.operatorCode) ? error.operatorCode : "SOURCE_NOT_COMMITTED"); }
  const hashes = manifest();
  if (hashes.harnessSha256 !== "fab74b03e8639e0fd72992e1655fbba7301ce8bc9096105a1f899ffe0e73f913" ||
      hashes.protocolSha256 !== "ebe9713b8209d941d90ee082954abcff3154ae45cac3692d76e87251298e1efa") stop("SOURCE_BINDING_MISMATCH");
  return { sourceCommit, ...hashes, files, nodeVersion: process.version, nodeExecutableSha256: sha256(readFileSync(process.execPath)) };
}

export async function main(args = process.argv.slice(2)) {
  let dispatched = false;
  try {
    if (args.length === 1 && args[0] === "--manifest") {
      process.stdout.write(`${JSON.stringify({ schemaVersion: "core-e1-source-manifest-v1", source: inspectSource() })}\n`);
      return 0;
    }
    if (args.length !== 4 || args[0] !== "--input-fd" || !/^(?:[3-9]|[1-9][0-9]{1,3})$/.test(args[1]) ||
        Number(args[1]) > 1024 || args[2] !== "--approval-sha256" || !isDigest(args[3])) stop("ARGUMENTS_REQUIRED");
    const source = inspectSource(Number(args[1]));
    let input = await readPrivateInput(Number(args[1]));
    let prepared;
    try { prepared = prepareOperator(input, args[3], source); } finally { input = undefined; }
    let report;
    const inventoryObserver = prepared.config.mode === "session-anchor" ? prepareInventoryObserver(
      join(homedir(), ".imulab-e1-approval-ledger"), { approvalRecordSha256: args[3],
        runId: prepared.proof.runId, sourceCommit: source.sourceCommit }) : undefined;
    const cancellation = new AbortController();
    const cancel = () => cancellation.abort();
    const signals = prepared.config.mode === "session-anchor" ? ["SIGINT", "SIGTERM", "SIGHUP"] : [];
    for (const signal of signals) process.on(signal, cancel);
    try {
      dispatched = true;
      report = await runE1Probe({ config: prepared.config, bindings: prepared.bindings,
        transport: createManagedTransport(prepared.credentials, prepared.config.mode), inventoryObserver, signal: cancellation.signal });
      report.operator = { ...prepared.proof, clock: { wall: "Date.now", monotonic: "performance.now", unit: "milliseconds", skewBoundMs: null },
        cleanupInventory: { status: "SEPARATE_OPERATOR_RECEIPT_REQUIRED", receiptSha256: null, residualResourceCount: null },
        caseCoverage: { "E1-01": "LOGIN_ONLINE_CONTROLS_ONLY", "E1-02": "REFRESH_DEVICE_OBSERVATIONS_ONLY", "E1-05": ["observe", "session-anchor"].includes(prepared.config.mode) ? "NOT_RUN" : "SELECTED_SCOPE_ONLY" } };
    } finally {
      for (const signal of signals) process.removeListener(signal, cancel);
      prepared = undefined;
    }
    process.stdout.write(`${JSON.stringify(report)}\n`);
    return report.status === "OBSERVED_NOT_ACCEPTED" ? 0 : 2;
  } catch (error) {
    process.stdout.write(`${JSON.stringify({ schemaVersion: "core-e1-operator-blocked-v1", status: "BLOCKED",
      reason: safeCodes.has(error?.operatorCode) ? error.operatorCode : "OPERATOR_UNAVAILABLE", evidenceClass: "blocked",
      managedCalls: dispatched ? null : 0, transportCalls: dispatched ? null : 0,
      cleanup: { status: dispatched ? "OPERATOR_RECONCILIATION_REQUIRED" : "NOT_NEEDED", residualResourceCount: null }, core05Accepted: false })}\n`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
