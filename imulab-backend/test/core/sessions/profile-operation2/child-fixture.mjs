// Synthetic child for the exchange tests. It reads the packet the way the worker does and never contacts anything.
import { writeSync } from "node:fs";
import { readPrivateInput } from "../../platform-e1/private-input.mjs";
import { watchControlPipe } from "./worker.mjs";

const mode = process.argv[2];
const failed = { schemaVersion: "profile-operation2-child-v1", poolsClosed: true,
  dispatch: { https: 0, login: 0, jwks: 0, user: 0, logout: 0, sql: 0, connections: 0, http: 0 },
  evidence: { a: { signedAnchor: null, projections: [], steps: [], cleanup: "RECONCILIATION_REQUIRED", failure: "PROOF_FAILED" }, b: null, failure: "PROOF_FAILED" } };
const packet = JSON.parse(await readPrivateInput(3));
writeSync(2, Object.hasOwn(packet, "ownerPassword") ? "FIXTURE_OWNER_SEEN\n" : "FIXTURE_NO_OWNER\n");
const backend = { role: "imulab_session_runtime", database: "postgres", application: "NOT_OBSERVED", pid: 1, backendStart: "2026-10-31 12:00:00+00" };
if (mode === "too-many") for (let pid = 1; pid <= 11; pid += 1) writeSync(4, `${JSON.stringify({ ...backend, pid })}\n`);
else writeSync(4, `${JSON.stringify(backend)}\n`);
if (mode === "leak") { writeSync(1, JSON.stringify({ ...failed, schemaVersion: packet.passwordA })); process.exit(0); }
if (mode === "safe") { writeSync(1, JSON.stringify(failed)); process.exit(0); }
// "graceful" stops work when asked, the way the worker does. "hang" ignores the request and must be killed.
// "finished" ends the way a normal run does, with the parent still holding the pipe, and with no forced exit: nothing may keep it alive.
const control = watchControlPipe(5, () => { if (mode === "graceful") { writeSync(1, JSON.stringify(failed)); process.exit(0); } });
if (mode === "finished") { writeSync(1, JSON.stringify(failed)); control.destroy(); }
else setInterval(() => {}, 1000);
