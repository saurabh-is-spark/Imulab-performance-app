import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import { writeSync } from "node:fs";
import { EventEmitter } from "node:events";
import { readPrivateInput } from "../../platform-e1/private-input.mjs";
import { createWorkerDiagnostics, diagnosedReply } from "./binding-diagnostics.mjs";
import { approvalFixture } from "./binding-fixture.mjs";
import { fixed, poolOptions } from "./binding-policy.mjs";
import { proveRestricted, proveCredentialDenial } from "./binding-proof.mjs";

const scenario = process.argv[2];
const emit = value => writeSync(4, `${JSON.stringify(value)}\n`);
const diagnostics = createWorkerDiagnostics(emit);
const secret = "SYNTHETIC_PRIVATE_DIAGNOSTIC_MARKER";
const error = code => Object.assign(new Error(secret), { code, detail: secret, hint: secret, parameters: secret, token: secret });
const approval = approvalFixture();
const packet = JSON.parse(await readPrivateInput(3));
let principalInserted = false;
const clientFor = role => Object.assign(new EventEmitter(), {
  connectionParameters: poolOptions(approval, role, packet.credentials.runtime),
  connection: { stream: { encrypted: true, authorized: true, getProtocol: () => "TLSv1.3" } },
  release() {},
  async query(sql) {
    if (scenario === "identity-query") throw error("42501");
    const one = row => ({ rows: [row], rowCount: 1 });
    if (sql.includes("AS bound_role")) return one({ bound_role: role });
    if (sql.includes('AS "backendStart"')) return one({ role, database: fixed.database, pid: role === fixed.runtimeRole ? 41 : 42,
      backendStart: scenario === "identity-validate" ? null : "2026-10-11 21:46:50.123456+00" });
    if (sql.includes("END AS application")) return one({ application: "POOLER_LABEL" });
    if (sql.includes("AS now_ms")) return one({ now_ms: "1791755200000", database_name: fixed.database,
      backend_pid: role === fixed.runtimeRole ? 41 : 42, transaction_id: "1", isolation: "serializable" });
    if (sql.includes("SELECT rolsuper")) return one({ rolsuper: false, rolbypassrls: false, rolcreaterole: false,
      rolcreatedb: false, rolreplication: false, rolinherit: false, owns_schema: false, has_membership: false });
    if (sql.includes("SELECT * FROM imulab_private.identity_bootstraps")) return one({ id: approval.mapping.approvalId,
      subject_id: fixed.subjectId, external_subject: fixed.externalSubject, client_id: fixed.subjectId, partner_id: null, role: "client" });
    if (sql.includes("SELECT subject_id FROM imulab_private.subject_mappings")) return one({ subject_id: fixed.subjectId });
    if (sql.includes("SELECT bootstrap_id FROM imulab_private.identity_principals")) return principalInserted ? one({ bootstrap_id: approval.mapping.approvalId }) : { rows: [], rowCount: 0 };
    if (sql.includes("INSERT INTO imulab_private.identity_principals")) { principalInserted = true; return { rows: [], rowCount: 1 }; }
    if (/^(BEGIN|SET LOCAL|SELECT set_config|INSERT INTO imulab_private.subject_mappings|COMMIT|ROLLBACK)/.test(sql)) return { rows: [], rowCount: 0 };
    throw new Error("Unexpected synthetic SQL operation.");
  },
});
const pools = Object.fromEntries([["runtime", fixed.runtimeRole], ["operator", fixed.operatorRole]].map(([name, role]) => [name, {
  async connect() {
    if (scenario.startsWith("denial")) throw error(scenario === "denial-partial" && role === fixed.operatorRole ? "ECONNRESET" : "28P01");
    if (scenario === "acquire") throw error("28P01");
    if (scenario === "unknown") throw error(secret);
    const client = clientFor(role);
    if (["socket", "original-and-close"].includes(scenario)) client.connectionParameters.user = "wrong-user";
    return client;
  },
}]));

if (scenario === "malformed") { emit({ diagnostic: [6, 99, 0] }); process.exit(2); }
if (scenario === "truncated") { writeSync(4, '{"diagnostic":[6,1,0]'); process.exit(2); }
if (scenario === "overflow") { writeSync(4, "x".repeat(4097)); process.exit(2); }
if (scenario === "extra-fields") { emit({ diagnostic: [6, 1, 0], role: fixed.runtimeRole, pid: 41 }); process.exit(2); }

const reply = await diagnosedReply(diagnostics, async step => {
  await step("HOST_GUARD", "NONE", () => {});
  if (scenario === "interrupted") await step("ACQUIRE", "RUNTIME", () => { process.kill(process.pid, "SIGKILL"); });
  await step("PRIVATE_PACKET", "NONE", () => {});
  await step("SOURCE_APPROVAL", "NONE", () => {});
  await step("POOL_SETUP", "NONE", () => {});
  const recordConnection = value => {
    if (scenario === "identity-emit") throw error("EPIPE");
    emit(value);
  };
  const denial = scenario.startsWith("denial");
  const proof = await step(denial ? "CREDENTIAL_DENIAL" : "RESTRICTED_PROOF", "NONE", () => denial ?
    proveCredentialDenial(pools, { approval, step, recordConnection, recordDenial: role => emit({ credentialDenied: role }) }) :
    proveRestricted(approval, pools, { step, recordConnection }));
  return step(denial ? "DENIAL_COMPLETE" : "PROOF_COMPLETE", "NONE", () => proof);
}, async step => {
  let failure;
  for (const role of ["RUNTIME", "OPERATOR"]) {
    try { await step("POOL_CLOSE", role, () => {
      if (["original-and-close", "close-only"].includes(scenario) && role === "RUNTIME") throw error("ECONNRESET");
    }); } catch (caught) { failure ??= caught; }
  }
  if (failure) throw failure;
});
if (scenario === "lying-reply") reply.diagnostics.work.lastCompleted = { stage: "HOST_GUARD", role: "NONE" };
if (networkAttempts.length) throw new Error("Local fixture attempted network access.");
process.stdout.write(`${JSON.stringify(reply)}\n`);
process.exitCode = reply.status === "PASSED" ? 0 : 2;
