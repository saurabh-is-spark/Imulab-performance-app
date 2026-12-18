// Writes one approval bundle for the profile run, outside the repository, after the user's specific approval. It starts nothing and contacts nothing.
// node issue-approval.mjs --approved-by <label> --evidence-sha256 <hex> --observed-at-ms <ms> --expected-package-sha256 <hex> --expected-pins-sha256 <hex>
//   --hook-enabled yes --baseline-observed yes --safeguards-verified yes --cleanup-ready yes [--baseline <json>]
// The expected values are copied from the QA-accepted record, so the tool refuses any other code on disk. A later commit that only adds records is allowed, and the approval pins the commit it was issued at. Each "yes" states something a person observed.
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { inspectSource, validate, caps, scope, schemaVersion, fixed, hash, initialBaseline, validBaseline } from "./policy.mjs";

const args = process.argv.slice(2);
const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const attested = name => { if (option(name) !== "yes") throw new Error(`${name} yes is required.`); return true; };
const baseline = option("--baseline") ? JSON.parse(option("--baseline")) : initialBaseline;
if (!validBaseline(baseline)) throw new Error("Invalid baseline.");
const source = inspectSource();
if (source.pinsSha256 !== option("--expected-pins-sha256") || source.packageSha256 !== option("--expected-package-sha256")) throw new Error("This is not the QA-accepted code.");
const now = Date.now();
const approval = { schemaVersion, scope, runId: randomUUID(), issuedAtMs: now, expiresAtMs: now + 900000, source, caps, baseline,
  operator: { projectRef: fixed.projectRef, hookBodySha256: fixed.hookBodySha256, evidenceSha256: option("--evidence-sha256"), observedAtMs: Number(option("--observed-at-ms")),
    hookEnabled: attested("--hook-enabled"), baselineObserved: attested("--baseline-observed"), safeguardsVerified: attested("--safeguards-verified"), cleanupReady: attested("--cleanup-ready"), approvedBy: option("--approved-by") } };
const text = JSON.stringify(approval);
const digest = hash(text);
validate(text, digest, approval.source, now);
const directory = join(homedir(), ".imulab-profile-operation2-approvals");
mkdirSync(directory, { recursive: true, mode: 0o700 });
const location = join(directory, `approval-${approval.runId}.json`);
writeFileSync(location, text, { flag: "wx", mode: 0o600 });
process.stdout.write(`${JSON.stringify({ location, approvalSha256: digest, runId: approval.runId, expiresAtMs: approval.expiresAtMs })}\n`);
