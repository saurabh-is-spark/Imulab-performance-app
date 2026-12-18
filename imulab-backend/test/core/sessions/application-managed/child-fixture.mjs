import { writeSync } from "node:fs";
import { readPrivateInput } from "../../platform-e1/private-input.mjs";
import { checkHost } from "../../platform-e1/launcher.mjs";
import { privatePacket } from "./worker.mjs";
import { fixed } from "./policy.mjs";

let stage = "ENVIRONMENT";
try {
  checkHost();
  stage = "PRIVATE_DESCRIPTOR";
  const input = await readPrivateInput(3);
  stage = "PACKET";
  const packet = privatePacket(input);
  stage = "REPLY";
  writeSync(4, `${JSON.stringify({ role: fixed.runtimeRole, database: fixed.database, application: "NOT_OBSERVED",
    pid: process.pid, backendStart: "2026-10-12 00:00:00+00" })}\n`);
  if (process.argv[2] === "hang") await new Promise(resolve => setTimeout(resolve, 30000));
  if (process.argv[2] === "leak") writeSync(1, packet.passwordA);
  else writeSync(1, JSON.stringify({ schemaVersion: "core-application-managed-child-v1", poolsClosed: true,
    evidence: { signedAnchor: null, projections: [], logout: null, denial: false, cleanup: "RECONCILIATION_REQUIRED", failure: "PROOF_FAILED" },
    dispatch: { https: 0, login: 0, jwks: 0, user: 0, logout: 0, sql: 0, connections: 0, http: 0 } }));
} catch { writeSync(2, `FIXTURE_${stage}\n`); process.exitCode = 2; }
