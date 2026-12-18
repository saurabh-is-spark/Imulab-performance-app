// Writes the evidence and approval bundles for one athlete's provider recovery, outside the repository, after the user's specific approval. It contacts nothing.
// node issue-recovery.mjs --athlete a|b --approved-by <label> --observed-by <label> --observed-at-ms <ms> --residual-sessions <n>
//   --primary-run <uuid> --primary-commit <sha> --primary-approval-sha256 <hex> --primary-failure FAILED_RECONCILE|LOST_RECEIPT [--primary-result-sha256 <hex>]
//   --application-state-sha256 <hex> --inventory-sha256 <hex> --settings-sha256 <hex> --child-stopped yes --runtime-contained yes --hook-disabled yes
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { athletes, fixed, hash } from "./policy.mjs";
import { caps, scope, validate, inspectSource, requireConsumedPrimary } from "./recovery.mjs";

const args = process.argv.slice(2);
const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const attested = name => { if (option(name) !== "yes") throw new Error(`${name} yes is required.`); return true; };
const athlete = option("--athlete");
if (!Object.hasOwn(athletes, athlete)) throw new Error("--athlete must be a or b.");
const primary = { runId: option("--primary-run"), sourceCommit: option("--primary-commit"), approvalSha256: option("--primary-approval-sha256"),
  failure: option("--primary-failure"), resultSha256: option("--primary-result-sha256") ?? null };
const observedAtMs = Number(option("--observed-at-ms"));
const evidence = JSON.stringify({ schemaVersion: "profile-operation2-recovery-evidence-v1", primary, projectRef: fixed.projectRef, athlete, externalSubject: athletes[athlete].externalSubject,
  observedAtMs, residualSessions: Number(option("--residual-sessions")), childStopped: attested("--child-stopped"), runtimeContained: attested("--runtime-contained"), hookDisabled: attested("--hook-disabled"),
  applicationStateSha256: option("--application-state-sha256"), inventoryReceiptSha256: option("--inventory-sha256"), settingsReceiptSha256: option("--settings-sha256"), observedBy: option("--observed-by") });
const now = Date.now();
const source = inspectSource();
const approval = JSON.stringify({ schemaVersion: "profile-operation2-recovery-approval-v1", scope, runId: randomUUID(), athlete, issuedAtMs: now, expiresAtMs: now + 900000, source, caps,
  primary, evidenceSha256: hash(evidence), approvedBy: option("--approved-by") });
const digest = hash(approval);
validate(approval, digest, evidence, source, now);
requireConsumedPrimary(primary, undefined, observedAtMs);
const directory = join(homedir(), ".imulab-profile-operation2-approvals");
mkdirSync(directory, { recursive: true, mode: 0o700 });
const stamp = JSON.parse(approval).runId;
writeFileSync(join(directory, `recovery-approval-${stamp}.json`), approval, { flag: "wx", mode: 0o600 });
writeFileSync(join(directory, `recovery-evidence-${stamp}.json`), evidence, { flag: "wx", mode: 0o600 });
process.stdout.write(`${JSON.stringify({ approval: join(directory, `recovery-approval-${stamp}.json`), evidence: join(directory, `recovery-evidence-${stamp}.json`), approvalSha256: digest })}\n`);
