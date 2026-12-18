import { constants, closeSync, fstatSync, lstatSync, openSync, readSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";

// Read only a public-in-content coordination cue, never private input or tokens.
export function readInventoryCue(directory, proof, now = Date.now()) {
  const stopped = (reason) => ({ state: "STOP", reason });
  if (typeof directory !== "string" || !isAbsolute(directory) || !/^[a-f0-9]{64}$/.test(proof?.approvalRecordSha256 ?? "") ||
      !/^[a-f0-9]{40}$/.test(proof?.sourceCommit ?? "") ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(proof?.runId ?? "") ||
      !Number.isSafeInteger(now)) return stopped("INVALID_BINDING");
  let fd;
  try {
    const dir = lstatSync(directory);
    if (!dir.isDirectory() || dir.uid !== process.getuid() || (dir.mode & 0o077) !== 0) return stopped("UNSAFE_DIRECTORY");
    try {
      lstatSync(join(directory, `outcome-${proof.approvalRecordSha256}.json`));
      return stopped("ATTEMPT_FINISHED");
    } catch (error) { if (error.code !== "ENOENT") throw error; }
    try {
      fd = openSync(join(directory, `inventory-${proof.approvalRecordSha256}.json`), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    } catch (error) { if (error.code === "ENOENT") return { state: "WAITING" }; throw error; }
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.nlink !== 1 || (stat.mode & 0o077) !== 0 || stat.size > 2048) return stopped("UNSAFE_CUE");
    const bytes = Buffer.alloc(2049);
    const size = readSync(fd, bytes, 0, bytes.length, 0);
    if (size > 2048) return stopped("UNSAFE_CUE");
    const raw = bytes.subarray(0, size).toString("utf8");
    if (!raw.endsWith("\n")) return { state: "WAITING_FOR_COMPLETE_WRITE" };
    const cue = JSON.parse(raw);
    if (Object.keys(cue).sort().join(",") !== ["schemaVersion", "approvalRecordSha256", "sourceCommit", "runId", "openedAtMs", "scheduledCloseAtMs", "use"].sort().join(",") ||
        cue.schemaVersion !== "core-e1-inventory-window-cue-v1" || cue.use !== "COORDINATION_ONLY_NOT_PROVIDER_EVIDENCE" ||
        ["approvalRecordSha256", "sourceCommit", "runId"].some((key) => cue[key] !== proof[key]) ||
        !Number.isSafeInteger(cue.openedAtMs) || cue.openedAtMs < 0 || !Number.isSafeInteger(cue.scheduledCloseAtMs) ||
        cue.scheduledCloseAtMs - cue.openedAtMs !== 45000) return stopped("INVALID_CUE");
    if (now < cue.openedAtMs || now >= cue.scheduledCloseAtMs) return stopped("WINDOW_NOT_CURRENT");
    return { state: "WINDOW_OPEN", ...cue, remainingMs: cue.scheduledCloseAtMs - now };
  } catch { return stopped("CUE_UNAVAILABLE"); }
  finally { if (fd !== undefined) closeSync(fd); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [approvalRecordSha256, sourceCommit, runId] = process.argv.slice(2);
  const result = readInventoryCue(join(homedir(), ".imulab-e1-approval-ledger"), { approvalRecordSha256, sourceCommit, runId });
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exitCode = result.state === "STOP" ? 2 : 0;
}
