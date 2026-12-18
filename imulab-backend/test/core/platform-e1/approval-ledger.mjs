import { constants, closeSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { isDigest, stop } from "./operator-policy.mjs";

function privateDirectory(directory) {
  const stat = lstatSync(directory);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0) stop("LEDGER_PRIVATE_DIRECTORY_REQUIRED");
}
function syncDirectory(directory) {
  const descriptor = openSync(directory, constants.O_RDONLY | constants.O_NOFOLLOW);
  try { fsyncSync(descriptor); } finally { closeSync(descriptor); }
}
function writeOnce(directory, name, value) {
  let descriptor;
  try {
    descriptor = openSync(join(directory, name), constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    const stat = fstatSync(descriptor);
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0) stop("LEDGER_PRIVATE_DIRECTORY_REQUIRED");
    writeFileSync(descriptor, `${JSON.stringify(value)}\n`);
    fsyncSync(descriptor);
  } finally { if (descriptor !== undefined) closeSync(descriptor); }
  syncDirectory(directory);
}

export function claimApproval(directory, proof) {
  if (typeof directory !== "string" || !isAbsolute(directory) || !isDigest(proof?.approvalRecordSha256) || typeof proof.runId !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(proof.runId) ||
      typeof proof.sourceCommit !== "string" || !/^[a-f0-9]{40}$/.test(proof.sourceCommit)) stop("LEDGER_INPUT_INVALID");
  try {
    const parent = lstatSync(dirname(directory));
    if (!parent.isDirectory() || parent.uid !== process.getuid() || (parent.mode & 0o022) !== 0) stop("LEDGER_PRIVATE_DIRECTORY_REQUIRED");
    try { mkdirSync(directory, { mode: 0o700 }); syncDirectory(dirname(directory)); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
    privateDirectory(directory);
    const claim = { schemaVersion: "core-e1-approval-claim-v1", approvalRecordSha256: proof.approvalRecordSha256,
      runId: proof.runId, sourceCommit: proof.sourceCommit, claimedAtMs: Date.now(), state: "CONSUMED_NO_AUTOMATIC_RETRY" };
    writeOnce(directory, `run-${proof.runId}.json`, claim);
    writeOnce(directory, `approval-${proof.approvalRecordSha256}.json`, claim);
    return { directory, approvalRecordSha256: proof.approvalRecordSha256 };
  } catch (error) {
    stop(error?.code === "EEXIST" ? "APPROVAL_ALREADY_CONSUMED" : error?.operatorCode === "LEDGER_PRIVATE_DIRECTORY_REQUIRED" ? error.operatorCode : "LEDGER_UNAVAILABLE");
  }
}

export function recordOutcome(claim, { reportSha256, exitCode }) {
  if (!isDigest(claim?.approvalRecordSha256) || (reportSha256 !== null && !isDigest(reportSha256)) || ![0, 2, null].includes(exitCode)) stop("LEDGER_INPUT_INVALID");
  try {
    privateDirectory(claim.directory);
    writeOnce(claim.directory, `outcome-${claim.approvalRecordSha256}.json`, { schemaVersion: "core-e1-launcher-outcome-v1",
      approvalRecordSha256: claim.approvalRecordSha256, reportSha256, exitCode, recordedAtMs: Date.now(),
      cleanup: "SEPARATE_OPERATOR_INVENTORY_REQUIRED" });
  } catch { stop("LEDGER_OUTCOME_UNAVAILABLE"); }
}

// A coordination cue only. It cannot establish a provider fact or authorize a retry.
export function prepareInventoryObserver(directory, proof) {
  if (typeof directory !== "string" || !isAbsolute(directory) || !isDigest(proof?.approvalRecordSha256) ||
      !/^[a-f0-9]{40}$/.test(proof?.sourceCommit ?? "") ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(proof?.runId ?? "")) stop("LEDGER_INPUT_INVALID");
  const name = `inventory-${proof.approvalRecordSha256}.json`;
  const requireAbsent = (filename) => {
    try { lstatSync(join(directory, filename)); }
    catch (error) { if (error.code === "ENOENT") return; throw error; }
    stop("INVENTORY_OBSERVER_UNAVAILABLE");
  };
  try {
    privateDirectory(directory);
    for (const filename of [`approval-${proof.approvalRecordSha256}.json`, `run-${proof.runId}.json`]) {
      const fd = openSync(join(directory, filename), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const stat = fstatSync(fd);
        if (!stat.isFile() || stat.uid !== process.getuid() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0 || stat.size > 2048) throw new Error();
        const bytes = Buffer.alloc(2049);
        const size = readSync(fd, bytes, 0, bytes.length, 0);
        if (size > 2048) throw new Error();
        const claim = JSON.parse(bytes.subarray(0, size).toString("utf8"));
        if (claim.schemaVersion !== "core-e1-approval-claim-v1" || claim.state !== "CONSUMED_NO_AUTOMATIC_RETRY" ||
            ["approvalRecordSha256", "sourceCommit", "runId"].some((key) => claim[key] !== proof[key])) throw new Error();
      } finally { closeSync(fd); }
    }
    requireAbsent(name);
    requireAbsent(`outcome-${proof.approvalRecordSha256}.json`);
  } catch { stop("INVENTORY_OBSERVER_UNAVAILABLE"); }
  return (window) => {
    try {
      if (!window || Object.keys(window).sort().join(",") !== "openedAtMs,scheduledCloseAtMs" ||
          !Number.isSafeInteger(window.openedAtMs) || window.openedAtMs < 0 ||
          !Number.isSafeInteger(window.scheduledCloseAtMs) || window.scheduledCloseAtMs - window.openedAtMs !== 45000) throw new Error();
      privateDirectory(directory);
      requireAbsent(`outcome-${proof.approvalRecordSha256}.json`);
      writeOnce(directory, name, { schemaVersion: "core-e1-inventory-window-cue-v1",
        approvalRecordSha256: proof.approvalRecordSha256, sourceCommit: proof.sourceCommit, runId: proof.runId,
        openedAtMs: window.openedAtMs, scheduledCloseAtMs: window.scheduledCloseAtMs,
        use: "COORDINATION_ONLY_NOT_PROVIDER_EVIDENCE" });
    } catch { stop("INVENTORY_OBSERVER_UNAVAILABLE"); }
  };
}
