// QA probe: does the schedule fit the child limits once it goes through the same pool wrapper the real worker uses?
// QA_LATENCY_MS and QA_PROVIDER_MS add a delay per SQL statement and per provider call.
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { temporaryCredential } from "../../../imulab-backend/test/core/sessions/application-install/binding-database.mjs";
import { provisionRuntime } from "../../../imulab-backend/test/core/sessions/profile-operation2/database.mjs";
import { initialBaseline, caps } from "../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs";
import { afterOperation1, ownerClient, faithfulRun } from "./helpers.mjs";

const latencyMs = Number(process.env.QA_LATENCY_MS ?? 0); const providerMs = Number(process.env.QA_PROVIDER_MS ?? 0);

test(`QA budget: worker-shaped run with ${latencyMs} ms per statement and ${providerMs} ms per provider call`, { timeout: 400000 }, async context => {
  const { database, owner, target } = await afterOperation1();
  try {
    const state = { connections: [] };
    const client = await ownerClient(owner);
    try { await provisionRuntime(client, temporaryCredential(), state, target, initialBaseline); } finally { await client.release(); }
    const run = await faithfulRun(database, target, initialBaseline, randomUUID(), { latencyMs, providerMs });
    const summary = { failure: run.evidence.failure, aSteps: run.evidence.a.steps.length, bSteps: run.evidence.b?.steps.length, dispatch: run.budget.snapshot(),
      physical: run.stats.physical, backends: run.records.length, elapsedMs: run.stats.elapsedMs, instancesMs: run.stats.instances,
      maxRequest: run.stats.requests.reduce((m, r) => r.ms > m.ms ? r : m, { ms: 0 }), maxSql: run.stats.requests.reduce((m, r) => r.sql > m.sql ? r : m, { sql: 0 }) };
    console.log("QA_BUDGET", JSON.stringify(summary));
    console.log("QA_REQUESTS", JSON.stringify(run.stats.requests));
    console.log("QA_CONNECTS", JSON.stringify(run.stats.connects), JSON.stringify({ a: run.evidence.a.steps, aFail: run.evidence.a.failure, b: run.evidence.b }));
    context.diagnostic(JSON.stringify(summary));
    assert.ok(run.budget.snapshot().sql <= caps.childSql);
    assert.equal(run.evidence.failure, null);
  } finally { await database.dispose(); }
});
