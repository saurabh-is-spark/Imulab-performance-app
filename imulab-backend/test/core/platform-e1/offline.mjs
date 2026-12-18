import { runE1Probe } from "./probe.mjs";
import { syntheticFixture } from "./fixture.mjs";

globalThis.fetch = async () => { throw new Error("Offline E1 evidence forbids network access."); };
const evidence = [];
for (const mode of ["observe", "logout-local", "logout-global"]) evidence.push(await runE1Probe(syntheticFixture(mode)));
process.stdout.write(`${JSON.stringify({ evidenceClass: "local_injected", managedCalls: 0, evidence }, null, 2)}\n`);
if (evidence.some((entry) => entry.status !== "OBSERVED_NOT_ACCEPTED")) process.exitCode = 1;
