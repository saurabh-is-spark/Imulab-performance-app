import { pathToFileURL } from "node:url";
import { checkHost, readApprovalBundle } from "../../platform-e1/launcher.mjs";
import { readRecoveryPassword } from "../../platform-e1/terminal-input.mjs";
import { inspectSource, validate, requireConsumedPrimary, claim, outcome, reason } from "./policy.mjs";
import { recover } from "./recovery.mjs";

export async function main(args = process.argv.slice(2)) {
  let claimed; let password;
  try {
    checkHost();
    if (args.length === 1 && args[0] === "--manifest") { process.stdout.write(`${JSON.stringify(inspectSource())}\n`); return 0; }
    if (args.length !== 6 || args[0] !== "--approval-bundle" || args[2] !== "--approval-sha256" || args[4] !== "--evidence-bundle") throw new Error();
    const text = readApprovalBundle(args[1]); const approvalHash = args[3]; const evidenceText = readApprovalBundle(args[5]);
    const { approval, evidence } = validate(text, approvalHash, evidenceText, inspectSource());
    requireConsumedPrimary(approval.primary, undefined, evidence.observedAtMs);
    if (!process.stdin.isTTY || !process.stderr.isTTY) throw new Error();
    claimed = claim(approval, approvalHash);
    password = await readRecoveryPassword();
    validate(text, approvalHash, evidenceText, inspectSource()); requireConsumedPrimary(approval.primary, undefined, evidence.observedAtMs);
    const observed = await recover(password, Math.min(approval.expiresAtMs, evidence.observedAtMs + 300000));
    const report = { ...observed, runId: approval.runId, primary: approval.primary, evidenceSha256: approval.evidenceSha256 };
    outcome(claimed, report); process.stdout.write(`${JSON.stringify(report)}\n`);
    return report.status === "SIGNOUT_OBSERVED_PENDING_INVENTORY" ? 0 : 2;
  } catch (error) {
    const report = { schemaVersion: "core-application-recovery-blocked-v1", status: "FAILED_RECONCILE", reason: reason(error),
      providerSessionsAbsent: "INDEPENDENT_INVENTORY_REQUIRED", primaryFailurePreserved: true };
    if (claimed) try { outcome(claimed, report); } catch {}
    process.stdout.write(`${JSON.stringify(report)}\n`); return 2;
  } finally { password = undefined; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
