import { pathToFileURL } from "node:url";
import { checkHost, readApprovalBundle } from "../../platform-e1/launcher.mjs";
import { readProfileRunCredentials } from "./terminal-input.mjs";
import { inspectSource, validate, claim, outcome, code } from "./policy.mjs";
import { execute } from "./execute.mjs";

export async function main(args = process.argv.slice(2)) {
  let claimed; let credentials; let dispatched = false;
  try {
    checkHost();
    if (args.length === 1 && args[0] === "--manifest") { process.stdout.write(`${JSON.stringify(inspectSource())}\n`); return 0; }
    if (args.length !== 4 || args[0] !== "--approval-bundle" || args[2] !== "--approval-sha256") throw new Error();
    const text = readApprovalBundle(args[1]); const digest = args[3]; const source = inspectSource();
    const approval = validate(text, digest, source);
    if (!process.stdin.isTTY || !process.stderr.isTTY) throw new Error();
    claimed = claim(approval, digest);
    credentials = await readProfileRunCredentials();
    validate(text, digest, inspectSource());
    dispatched = true;
    const report = await execute(approval, text, digest, credentials);
    outcome(claimed, report); process.stdout.write(`${JSON.stringify(report)}\n`);
    return report.status === "OBSERVED_PENDING_OPERATOR" ? 0 : 2;
  } catch (error) {
    const report = { schemaVersion: "profile-operation2-blocked-v1", status: "FAILED_RECONCILE", reason: code(error), dispatched,
      hookDisabled: "OPERATOR_MUST_RESTORE_AND_RECORD", profileAccepted: false };
    if (claimed) try { outcome(claimed, report); } catch {}
    process.stdout.write(`${JSON.stringify(report)}\n`); return 2;
  } finally { if (credentials) credentials.ownerPassword = credentials.passwordA = credentials.passwordB = undefined; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
