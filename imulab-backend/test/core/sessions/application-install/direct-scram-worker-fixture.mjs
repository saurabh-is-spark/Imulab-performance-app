import { networkAttempts } from "../../platform-e1/boundary-candidate/local-only.mjs";
import { writeSync } from "node:fs";
import { checkHost } from "../../platform-e1/launcher.mjs";
import { readRestrictedPacket, createRestrictedPools } from "./binding-packet.mjs";
import { createWorkerDiagnostics, diagnosedReply } from "./binding-diagnostics.mjs";
import { syntheticSource } from "./binding-fixture.mjs";
import { fixed, requireTools, sourceFor, validateApproval, stop } from "./binding-policy.mjs";
import { bounded, recordBackend } from "./application-binding.mjs";
import { proveRestricted, proveCredentialDenial } from "./binding-proof.mjs";

const socket = process.argv[2];
const diagnostics = createWorkerDiagnostics(value => writeSync(4, `${JSON.stringify(value)}\n`));
let pools;
const reply = await diagnosedReply(diagnostics, async step => {
  await step("HOST_GUARD", "NONE", checkHost);
  const packet = await step("PRIVATE_PACKET", "NONE", readRestrictedPacket);
  const approval = await step("SOURCE_APPROVAL", "NONE", () => validateApproval(packet.approvalText, packet.approvalHash, syntheticSource));
  await step("POOL_SETUP", "NONE", () => {
    const { Pool } = requireTools("pg");
    function LocalPool(options) {
      if (options.host !== fixed.host || options.port !== fixed.port || options.database !== fixed.database ||
          ![fixed.runtimeRole, fixed.operatorRole].includes(options.user) || options.ssl?.ca !== approval.configuration.caPem ||
          options.ssl.rejectUnauthorized !== true || options.ssl.minVersion !== "TLSv1.2") stop("TARGET_MISMATCH");
      return new Pool({ ...options, host: socket, ssl: false });
    }
    pools = createRestrictedPools(LocalPool, approval, packet.credentials);
  });
  const controller = new AbortController();
  for (const pool of Object.values(pools)) pool.on("error", () => controller.abort());
  const source = { ...sourceFor(approval), mode: "local-test", host: socket };
  const checkSocket = (client, ignored, role) => {
    const actual = client.connectionParameters;
    if (actual.host !== socket || actual.database !== fixed.database || actual.port !== fixed.port || actual.user !== role || actual.ssl !== false) stop("TARGET_MISMATCH");
  };
  const recorded = [];
  const recordConnection = value => { recordBackend(approval, recorded, value); writeSync(4, `${JSON.stringify(value)}\n`); };
  let deniedCount = 0;
  const recordDenial = role => {
    if (role !== [fixed.runtimeRole, fixed.operatorRole][deniedCount++]) stop("CHILD_FAILED");
    writeSync(4, `${JSON.stringify({ credentialDenied: role })}\n`);
  };
  const proof = await step(packet.phase === "proof" ? "RESTRICTED_PROOF" : "CREDENTIAL_DENIAL", "NONE", () => packet.phase === "proof" ?
    proveRestricted(approval, pools, { source, checkSocket, recordConnection, signal: controller.signal, step }) :
    proveCredentialDenial(pools, { approval, checkSocket, recordConnection, recordDenial, step }));
  return step(packet.phase === "proof" ? "PROOF_COMPLETE" : "DENIAL_COMPLETE", "NONE", () => proof);
}, async step => {
  let failure;
  if (pools) for (const [name, pool] of Object.entries(pools)) {
    try { await step("POOL_CLOSE", name === "runtime" ? "RUNTIME" : "OPERATOR", () => bounded(() => pool.end(), 3000)); }
    catch (error) { failure ??= error; }
  }
  if (networkAttempts.length) stop("PROOF_FAILED");
  if (failure) throw failure;
});
process.stdout.write(`${JSON.stringify(reply)}\n`);
process.exitCode = reply.status === "PASSED" ? 0 : 2;
