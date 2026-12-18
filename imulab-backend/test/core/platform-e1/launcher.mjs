import { execFileSync, spawn } from "node:child_process";
import { constants, closeSync, fstatSync, openSync, readSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectSource, safeCodes as operatorCodes } from "./operator.mjs";
import { identityDigest, isDigest, prepareOperator, sha256, stop, validateOperatorBundle } from "./operator-policy.mjs";
import { claimApproval, recordOutcome } from "./approval-ledger.mjs";
import { readTerminalCredentials } from "./terminal-input.mjs";

const cleanEnvironment = { PATH: "/usr/bin:/bin" };
const fixedFixtures = Object.freeze({
  A: Object.freeze({ email: "e1-athlete-a-20261010-v2@imulab.invalid", expectedSub: "d9cba130-64e3-4a90-87c1-70a362e0b3d6" }),
  B: Object.freeze({ email: "e1-athlete-b-20261010-v2@imulab.invalid", expectedSub: "df80f9df-efc7-4500-99af-b558ce200f65" }),
});
const launcherCodes = new Set(["CLEAN_STARTUP_REQUIRED", "CORE_DUMPS_NOT_DISABLED", "BUNDLE_FILE_REQUIRED", "BUNDLE_FILE_INVALID",
  "LOCAL_TERMINAL_REQUIRED", "TERMINAL_INPUT_CANCELLED", "TERMINAL_INPUT_TIMEOUT", "LEDGER_INPUT_INVALID", "LEDGER_PRIVATE_DIRECTORY_REQUIRED",
  "APPROVAL_ALREADY_CONSUMED", "LEDGER_UNAVAILABLE", "LEDGER_OUTCOME_UNAVAILABLE", "OPERATOR_EXECUTION_UNCERTAIN"]);

export function approvedFixtureIdentities(approval) {
  if (approval?.identities?.A !== identityDigest(fixedFixtures.A) || approval?.identities?.B !== identityDigest(fixedFixtures.B)) stop("FIXTURE_ALLOWLIST_MISMATCH");
  return fixedFixtures;
}

export function checkHost() {
  if (process.execArgv.length || process.env.PATH !== cleanEnvironment.PATH ||
      Object.keys(process.env).some((name) => !["PATH", "PWD", "SHLVL", "_", "__CF_USER_TEXT_ENCODING"].includes(name))) stop("CLEAN_STARTUP_REQUIRED");
  try {
    const limits = execFileSync("/bin/sh", ["-c", "ulimit -S -c; ulimit -H -c"], { env: cleanEnvironment, encoding: "utf8", timeout: 3000, stdio: ["ignore", "pipe", "ignore"] });
    if (limits !== "0\n0\n") stop("CORE_DUMPS_NOT_DISABLED");
  } catch { stop("CORE_DUMPS_NOT_DISABLED"); }
  return { schemaVersion: "core-e1-launcher-host-v1", startup: "CLEAN", coreDumps: "HARD_AND_SOFT_DISABLED", managedCalls: 0 };
}

export function readApprovalBundle(location) {
  if (typeof location !== "string" || !isAbsolute(location)) stop("BUNDLE_FILE_REQUIRED");
  let descriptor;
  const buffer = Buffer.alloc(65537);
  try {
    descriptor = openSync(location, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = fstatSync(descriptor);
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.nlink !== 1 || (stat.mode & 0o022) !== 0 || stat.size > 65536) stop("BUNDLE_FILE_INVALID");
    let size = 0;
    while (size < buffer.length) {
      const count = readSync(descriptor, buffer, size, buffer.length - size, null);
      if (!count) break;
      size += count;
    }
    if (size > 65536) stop("BUNDLE_FILE_INVALID");
    return new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size));
  } catch { stop("BUNDLE_FILE_INVALID"); }
  finally { if (descriptor !== undefined) closeSync(descriptor); buffer.fill(0); }
}

export async function deliverOperator(input, approvalSha256) {
  const payload = Buffer.from(input, "utf8");
  if (payload.length > 65536 || !isDigest(approvalSha256)) { payload.fill(0); stop("PRIVATE_INPUT_TOO_LARGE"); }
  const operatorPath = fileURLToPath(new URL("./operator.mjs", import.meta.url));
  let child;
  let timer;
  const output = Buffer.alloc(65536);
  let size = 0;
  let failed = false;
  const cancel = () => { failed = true; child?.kill("SIGKILL"); };
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  try {
    child = spawn(process.execPath, [operatorPath, "--input-fd", "3", "--approval-sha256", approvalSha256],
      { env: cleanEnvironment, stdio: ["ignore", "pipe", "ignore", "pipe"] });
    for (const signal of signals) process.on(signal, cancel);
    timer = setTimeout(cancel, 120000);
    child.stdout.on("data", (chunk) => {
      if (chunk.length > output.length - size) { cancel(); return; }
      output.set(chunk, size); size += chunk.length;
    });
    child.stdio[3].on("error", () => { failed = true; });
    child.stdio[3].end(payload, () => payload.fill(0));
    const exitCode = await new Promise((resolve, reject) => { child.once("error", reject); child.once("close", resolve); });
    if (failed || ![0, 2].includes(exitCode)) stop("OPERATOR_EXECUTION_UNCERTAIN");
    let report;
    try { report = JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(output.subarray(0, size))); }
    catch { stop("OPERATOR_EXECUTION_UNCERTAIN"); }
    if (!["core-e1-observations-v1", "core-e1-operator-blocked-v1"].includes(report.schemaVersion) ||
        !["BLOCKED", "OBSERVED_NOT_ACCEPTED"].includes(report.status) || report.core05Accepted !== false ||
        (exitCode === 0 && report.status !== "OBSERVED_NOT_ACCEPTED")) stop("OPERATOR_EXECUTION_UNCERTAIN");
    return { bytes: Buffer.from(output.subarray(0, size)), exitCode };
  } catch { stop("OPERATOR_EXECUTION_UNCERTAIN"); }
  finally {
    clearTimeout(timer);
    for (const signal of signals) process.removeListener(signal, cancel);
    if (child && child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    child?.stdio[3]?.destroy(); payload.fill(0); output.fill(0);
  }
}

export async function main(args = process.argv.slice(2)) {
  let claim;
  let dispatched = false;
  let privateFlow = false;
  let credentials;
  let entered;
  let input;
  try {
    const host = checkHost();
    if (args.length === 1 && args[0] === "--check-host") { process.stdout.write(`${JSON.stringify(host)}\n`); return 0; }
    if (args.length === 1 && args[0] === "--manifest") {
      process.stdout.write(`${JSON.stringify({ schemaVersion: "core-e1-source-manifest-v1", source: inspectSource() })}\n`); return 0;
    }
    if (args.length !== 4 || args[0] !== "--approval-bundle" || args[2] !== "--approval-sha256" || !isDigest(args[3])) stop("ARGUMENTS_REQUIRED");
    privateFlow = true;
    const source = inspectSource();
    const reviewed = validateOperatorBundle(readApprovalBundle(args[1]), args[3], source);
    const fixtures = approvedFixtureIdentities(reviewed.approval);
    if (!process.stdin.isTTY || !process.stderr.isTTY) stop("LOCAL_TERMINAL_REQUIRED");
    claim = claimApproval(join(homedir(), ".imulab-e1-approval-ledger"), { approvalRecordSha256: args[3], runId: reviewed.approval.runId, sourceCommit: source.sourceCommit });
    entered = await readTerminalCredentials();
    credentials = { publishableKey: entered.publishableKey, identityA: { ...fixtures.A, password: entered.passwordA },
      identityB: { ...fixtures.B, password: entered.passwordB } };
    entered = undefined;
    input = JSON.stringify({ ...reviewed.bundle, credentials });
    prepareOperator(input, args[3], source);
    dispatched = true;
    const delivery = deliverOperator(input, args[3]);
    input = undefined;
    const outcome = await delivery;
    const raw = outcome.bytes.toString("utf8");
    for (const secret of [credentials.publishableKey, ...Object.values(credentials.identityA), ...Object.values(credentials.identityB)]) {
      if (raw.includes(secret)) { outcome.bytes.fill(0); stop("OPERATOR_EXECUTION_UNCERTAIN"); }
    }
    recordOutcome(claim, { reportSha256: sha256(outcome.bytes), exitCode: outcome.exitCode });
    try {
      await new Promise((resolve, reject) => process.stdout.write(outcome.bytes, (error) => error ? reject(error) : resolve()));
    } finally { outcome.bytes.fill(0); }
    return outcome.exitCode;
  } catch (error) {
    if (claim) try { recordOutcome(claim, { reportSha256: null, exitCode: null }); } catch {}
    process.stdout.write(`${JSON.stringify({ schemaVersion: "core-e1-launcher-blocked-v1", status: "BLOCKED",
      reason: launcherCodes.has(error?.operatorCode) || operatorCodes.has(error?.operatorCode) ? error.operatorCode : "LAUNCHER_UNAVAILABLE",
      managedCalls: dispatched ? null : 0, cleanup: dispatched ? "OPERATOR_RECONCILIATION_REQUIRED" : "NOT_NEEDED", core05Accepted: false })}\n`);
    return 2;
  } finally {
    credentials = entered = input = undefined;
    if (privateFlow) try { writeSync(2, "PRIVATE ENTRY CLOSED. Do not type or paste anything else. Close this dedicated terminal and return to the chat.\n"); } catch {}
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
