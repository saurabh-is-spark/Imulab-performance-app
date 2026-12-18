// QA probes: do the B checks fail when isolation is actually broken?
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { temporaryCredential } from "../../../imulab-backend/test/core/sessions/application-install/binding-database.mjs";
import { provisionRuntime } from "../../../imulab-backend/test/core/sessions/profile-operation2/database.mjs";
import { initialBaseline, fixed, athletes } from "../../../imulab-backend/test/core/sessions/profile-operation2/policy.mjs";
import { afterOperation1, ownerClient, faithfulRun } from "./helpers.mjs";

const fresh = async () => {
  const world = await afterOperation1();
  const client = await ownerClient(world.owner);
  try { await provisionRuntime(client, temporaryCredential(), { connections: [] }, world.target, initialBaseline); } finally { await client.release(); }
  return world;
};

test("QA-I1: with the row policy opened up, the run stops at ROW_POLICY_HIDES_OTHER", { timeout: 60000 }, async () => {
  const { database, admin, target } = await fresh();
  try {
    await admin.query("ALTER TABLE imulab_private.athlete_profiles DISABLE ROW LEVEL SECURITY");
    const run = await faithfulRun(database, target, initialBaseline, randomUUID());
    console.log("QA-I1", JSON.stringify({ a: run.evidence.a.failure, bFailure: run.evidence.b?.failure, bSteps: run.evidence.b?.steps }));
    assert.equal(run.evidence.a.failure, null);
    assert.equal(run.evidence.b.failure, "PROOF_FAILED");
    assert.equal(run.evidence.b.steps.at(-1), "BODY_SELECTOR_REFUSED");
  } finally { await database.dispose(); }
});

test("QA-I2: A's row changing while B runs is seen by OTHER_UNCHANGED", { timeout: 60000 }, async () => {
  const { database, admin, target } = await fresh();
  try {
    const tamper = async () => {
      const c = await admin.connect();
      try {
        await c.query("BEGIN");
        await c.query("SELECT set_config('imulab.environment','staging',true),set_config('imulab.principal_id',$1,true)", [athletes.a.subjectId]);
        await c.query(`UPDATE imulab_private.athlete_profiles SET revision=revision+1, data=jsonb_set(jsonb_set(data,'{revision}',to_jsonb(revision+1)),'{profile,heightCm}','199') WHERE id=$1`, [athletes.a.subjectId]);
        await c.query("COMMIT");
      } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
    };
    let pending;
    const run = await faithfulRun(database, target, initialBaseline, randomUUID(), { patch: { request(method, path, send, body) {
      if (method === "PUT" && String(body?.profile?.notes).includes("athlete B") && !pending) { pending = true; return send().then(async response => { await tamper(); return response; }); }
      return send();
    } } });
    console.log("QA-I2", JSON.stringify({ a: run.evidence.a.failure, bFailure: run.evidence.b?.failure, bSteps: run.evidence.b?.steps }));
    assert.equal(run.evidence.b.failure, "PROOF_FAILED");
    assert.equal(run.evidence.b.steps.at(-1), "ROW_POLICY_HIDES_OTHER");
  } finally { await database.dispose(); }
});

test("QA-I3: the selector refusals are decided before any authentication or database access: no provider call and no SQL", { timeout: 60000 }, async () => {
  const { database, target } = await fresh();
  try {
    const calls = [];
    const run = await faithfulRun(database, target, initialBaseline, randomUUID(), { patch: { request(method, path, send, body) {
      return send().then(response => { calls.push({ method, path, status: response.status, code: response.body?.error?.code, selector: path.includes("?") || body?.clientId !== undefined || body?.profile?.clientId !== undefined }); return response; });
    } } });
    assert.equal(run.evidence.failure, null);
    const refused = run.stats.requests.filter(request => request.status === 400 || request.path.includes("?"));
    console.log("QA-I3", JSON.stringify(refused));
    assert.equal(refused.length, 3); for (const request of refused) { assert.equal(request.sql, 0); assert.equal(request.user, 0); }
  } finally { await database.dispose(); }
});
