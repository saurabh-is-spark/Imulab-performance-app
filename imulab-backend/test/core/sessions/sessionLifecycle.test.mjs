import { networkAttempts } from "../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createSessionLifecycle } from "../../../src/auth/sessionLifecycle.mjs";
import { authorityFixture } from "./authority-fixture.mjs";

const invalid = { code: "INVALID_CREDENTIAL", status: 401 };
const unavailable = { code: "AUTHENTICATION_UNAVAILABLE", status: 503 };
const read = async transaction => ({ value: (await transaction.read("users", "record-a")).data.value });

test("inactive lifecycle: durable activation, terminal fences and outside-SQL cleanup", { timeout: 60000 }, async suite => {
  const fixture = await authorityFixture();
  const budgets = { requestMs: 5000, poolMs: 1000, authMs: 500, sqlMs: 3000 };
  let cleanupCalls = 0;
  let cleanupAction;
  const lifecycle = patch => createSessionLifecycle({ pool: fixture.pool, source: fixture.source, verify: fixture.verify,
    provider: { check: fixture.provider.check, async signOut(token, details) {
      cleanupCalls += 1;
      assert.equal(typeof token, "string");
      const retained = await fixture.retained();
      assert.ok(retained.session.revoked_at);
      assert.equal((await fixture.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
        WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
      return cleanupAction ? cleanupAction(details) : { status: "succeeded" };
    } }, budgets, ...patch });
  const business = input => fixture.authority().withTransaction(input.request, input.operation, read);
  const retained = async () => ({ ...(await fixture.retained()),
    identity: (await fixture.admin.query("SELECT action FROM imulab_private.identity_audit ORDER BY occurred_at,id")).rows.map(row => row.action),
    cleanup: (await fixture.admin.query("SELECT state FROM imulab_private.identity_cleanup")).rows.map(row => row.state),
    revision: Number((await fixture.admin.query("SELECT revision FROM imulab_private.fences WHERE id='identity:principal-a'")).rows[0].revision) });
  const empty = () => fixture.admin.query("TRUNCATE imulab_private.identity_sessions");
  const refresh = async input => {
    const issued = Math.floor(await fixture.now() / 1000);
    return { environment: "synthetic", token: fixture.signing.signToken({ ...fixture.signing.sampleClaims,
      iat: issued, exp: issued + 900, imulab_session_started_ms: input.started }) };
  };
  const scenario = (name, work) => suite.test(name, async () => {
    cleanupCalls = 0; cleanupAction = null;
    await work();
    assert.equal((await fixture.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    for (const call of fixture.state.calls) assert.equal(JSON.stringify(fixture.state.sql).includes(call.token), false);
  });
  suite.after(async () => {
    await fixture.database.dispose();
    assert.equal(existsSync(fixture.database.directory), false);
    assert.deepEqual(networkAttempts, []);
    suite.diagnostic("PostgreSQL 17.6 cluster/socket removed; zero external network attempts");
  });
  assert.equal((await fixture.admin.query("SHOW server_version_num")).rows[0].server_version_num, "170006");

  await scenario("positive activation preserves original creation/activity; only accepted business renews", async () => {
    const input = await fixture.reset(); await empty();
    assert.deepEqual(await lifecycle().activate(input.request), { active: true, sessionId: fixture.sessionId });
    let state = await retained();
    assert.equal(state.session.provider_created_at.getTime(), input.started);
    assert.equal(state.session.last_activity_at.getTime(), input.started);
    assert.deepEqual(state.identity, ["session_activated"]);
    assert.deepEqual(fixture.state.calls.map(call => call.action), ["activation-initial", "activation-final"]);
    assert.ok(fixture.state.calls.every(call => call.token === input.request.token));
    await lifecycle().activate(await refresh(input));
    state = await retained();
    assert.equal(state.session.last_activity_at.getTime(), input.started);
    assert.deepEqual(state.identity, ["session_activated"]);
    assert.deepEqual(await business(input), { value: "protected" });
    assert.ok((await retained()).session.last_activity_at.getTime() > input.started);
  });

  await scenario("concurrent first activation produces one immutable row and one audit", async () => {
    const input = await fixture.reset(); await empty();
    const results = await Promise.all([lifecycle().activate(input.request), lifecycle().activate(input.request)]);
    assert.ok(results.every(result => result.active));
    assert.deepEqual((await retained()).identity, ["session_activated"]);
    assert.equal(fixture.state.commits, 1);
  });

  await scenario("delayed first use creates an expired tombstone, never a new deadline", async () => {
    const input = await fixture.reset({ started: await fixture.now() - 1800000 }); await empty();
    await assert.rejects(lifecycle().activate(input.request), invalid);
    let state = await retained();
    assert.equal(state.session.revocation_reason, "expired");
    assert.equal(state.session.last_activity_at.getTime(), input.started);
    assert.deepEqual(state.identity, ["session_expired"]);
    assert.equal(state.revision, 2);
    await assert.rejects(lifecycle().activate(await refresh(input)), invalid);
    await fixture.restart();
    await assert.rejects(lifecycle().activate(await refresh(input)), invalid);
    state = await retained();
    assert.deepEqual(state.identity, ["session_expired"]);
    assert.equal(state.revision, 2);
  });

  for (const limit of ["idle", "absolute"]) {
    await scenario(`exact ${limit} equality persists expiry without accepted business`, async () => {
      const nowMs = await fixture.now();
      const deadline = nowMs + 1000;
      const input = await fixture.reset(limit === "idle" ? { started: deadline - 1800000 }
        : { started: deadline - 43200000, activity: nowMs - 100 });
      fixture.state.afterSql = async (sql, raw, result) => {
        if (sql.includes("pg_catalog.clock_timestamp()")) result.rows[0].now_ms = String(deadline);
      };
      await assert.rejects(lifecycle().activate(input.request), invalid);
      const state = await retained();
      assert.equal(state.session.revoked_at.getTime(), deadline);
      assert.equal(state.session.revocation_reason, "expired");
      assert.equal(state.receipts, 0); assert.equal(state.audits, 0);
      assert.deepEqual(state.identity, ["session_expired"]);
    });
  }

  await scenario("expiry during activation audit is durable and cannot renew away its deadline", async () => {
    const deadline = await fixture.now() + 300;
    const input = await fixture.reset({ started: deadline - 1800000 }); await empty();
    fixture.state.afterSql = async (sql, raw) => {
      if (sql.startsWith("INSERT INTO imulab_private.identity_audit")) await raw.query(
        "SELECT pg_sleep(greatest(0,($1::numeric-floor(extract(epoch FROM clock_timestamp())*1000))/1000)+0.02)", [deadline]);
    };
    await assert.rejects(lifecycle().activate(input.request), invalid);
    assert.equal((await retained()).session.revocation_reason, "expired");
    assert.equal((await retained()).session.last_activity_at.getTime(), input.started);
  });

  for (const variant of ["invalid", "unknown", "wrong-subject"]) {
    await scenario(`initial provider ${variant} cannot activate an absent session`, async () => {
      const input = await fixture.reset(); await empty();
      fixture.state.onProvider = async () => variant === "wrong-subject" ? { status: "valid", subject: "wrong" } : { status: variant };
      await assert.rejects(lifecycle().activate(input.request), variant === "invalid" ? invalid : unavailable);
      assert.equal((await retained()).session, undefined);
      assert.deepEqual((await retained()).identity, []);
      assert.equal(fixture.state.commits, 0);
    });
  }

  for (const variant of ["signature", "anchor", "mapping", "principal", "environment"]) {
    await scenario(`${variant} mismatch cannot activate or rebind identity`, async () => {
      const input = await fixture.reset();
      if (variant === "signature") {
        const parts = input.request.token.split(".");
        const signature = Buffer.from(parts[2], "base64url");
        signature[0] ^= 1; parts[2] = signature.toString("base64url"); input.request.token = parts.join(".");
      }
      if (variant === "anchor") input.request.token = fixture.signing.signToken({ ...fixture.signing.sampleClaims,
        iat: input.expires / 1000 - 900, exp: input.expires / 1000, imulab_session_started_ms: input.started - 1 });
      if (variant === "mapping") { await empty(); await fixture.admin.query("TRUNCATE imulab_private.subject_mappings"); }
      if (variant === "principal") { await empty(); await fixture.admin.query("TRUNCATE imulab_private.identity_principals"); }
      if (variant === "environment") input.request.environment = "other";
      await assert.rejects(lifecycle().activate(input.request), invalid);
      assert.deepEqual((await retained()).identity, []);
      assert.equal(fixture.state.commits, 0);
    });
  }

  await scenario("principal disabled denial persists terminal state but no business receipt", async () => {
    const input = await fixture.reset();
    await fixture.admin.query("UPDATE imulab_private.identity_principals SET enabled=false");
    await assert.rejects(business(input), invalid);
    const state = await retained();
    assert.equal(state.session.revocation_reason, "principal_disabled");
    assert.equal(state.revision, 2); assert.equal(state.receipts, 0); assert.equal(state.audits, 0);
  });

  await scenario("provider invalid after provisional business writes commits only terminal audit/fence", async () => {
    const input = await fixture.reset();
    fixture.state.onProvider = async (token, { action }) => action === "final-commit" ? { status: "invalid" } : undefined;
    const write = async transaction => {
      await transaction.update("users", { id: "record-a", value: "must-rollback" }, 1);
      return { updated: true };
    };
    await assert.rejects(fixture.authority({ policy: ({ actor }) => actor.subjectId === "principal-a" })
      .withTransaction(input.request, input.operation, write), invalid);
    const state = await retained();
    assert.equal(state.session.revocation_reason, "provider_revoked");
    assert.equal(state.receipts, 0); assert.equal(state.audits, 0);
    assert.equal(state.session.last_activity_at.getTime(), input.activity);
    assert.deepEqual(state.identity, ["session_revoked"]); assert.equal(state.revision, 2);
    assert.deepEqual((await fixture.admin.query("SELECT revision,data FROM imulab_private.users WHERE id='record-a'")).rows[0],
      { revision: 1, data: { id: "record-a", value: "protected" } });
  });

  await scenario("unverified expired JWT cannot supply identity for a terminal write", async () => {
    const nowMs = await fixture.now();
    const input = await fixture.reset({ started: nowMs - 1800000, expires: Math.floor(nowMs / 1000) * 1000 });
    await assert.rejects(lifecycle().activate(input.request), invalid);
    const state = await retained();
    assert.equal(state.session.revoked_at, null); assert.deepEqual(state.identity, []);
    assert.equal(fixture.state.commits, 0); assert.equal(fixture.state.calls.length, 0);
  });

  await scenario("same session UUID in another environment is not revoked or rebound", async () => {
    const input = await fixture.reset();
    await fixture.admin.query(`INSERT INTO imulab_private.identity_sessions
      SELECT 'other',issuer,session_id,subject_id,provider_created_at,last_activity_at,revoked_at,revocation_reason
      FROM imulab_private.identity_sessions`);
    await lifecycle().logout(input.request);
    assert.equal((await fixture.admin.query("SELECT revoked_at FROM imulab_private.identity_sessions WHERE environment='other'")).rows[0].revoked_at, null);
    assert.equal((await fixture.admin.query("SELECT count(*)::int AS count FROM imulab_private.identity_audit WHERE environment='other'")).rows[0].count, 0);
  });

  await scenario("conflicting session subject cannot be reassigned or revoked by this caller", async () => {
    const input = await fixture.reset(); await empty();
    await fixture.admin.query("INSERT INTO imulab_private.identity_sessions VALUES ('synthetic',$1,$2,'principal-b',$3,$3,NULL,NULL)",
      [fixture.source.issuer, fixture.sessionId, new Date(input.started)]);
    await assert.rejects(lifecycle().activate(input.request), invalid);
    await assert.rejects(lifecycle().logout(input.request), invalid);
    assert.equal((await retained()).session.subject_id, "principal-b");
    assert.equal((await retained()).session.revoked_at, null);
  });

  await scenario("logout commits revoke/fence/audit before successful outside-SQL cleanup", async () => {
    const input = await fixture.reset();
    assert.deepEqual(await lifecycle().logout(input.request), { revoked: true, cleanup: "succeeded" });
    const state = await retained();
    assert.equal(state.session.revocation_reason, "logout"); assert.equal(state.revision, 2);
    assert.deepEqual(state.identity, ["session_revoked"]); assert.deepEqual(state.cleanup, ["succeeded"]);
    assert.equal(cleanupCalls, 1);
    assert.deepEqual(await lifecycle().logout(await refresh(input)), { revoked: true, cleanup: "not_attempted" });
    assert.equal(cleanupCalls, 1);
    await assert.rejects(business(input), invalid);
    await assert.rejects(lifecycle().activate(await refresh(input)), invalid);
  });

  await scenario("failed cleanup remains separately recorded and never restores access", async () => {
    const input = await fixture.reset();
    cleanupAction = async () => { throw new Error("PRIVATE_PROVIDER_DETAIL"); };
    assert.deepEqual(await lifecycle().logout(input.request), { revoked: true, cleanup: "failed" });
    assert.deepEqual((await retained()).cleanup, ["failed"]);
    await assert.rejects(lifecycle().activate(await refresh(input)), invalid);
  });

  await scenario("cleanup timeout aborts signal, records failure and ignores late allow", async () => {
    const input = await fixture.reset();
    let signal;
    cleanupAction = async details => { signal = details.signal; await delay(70); return { status: "succeeded" }; };
    assert.deepEqual(await lifecycle({ budgets: { ...budgets, authMs: 25 } }).logout(input.request), { revoked: true, cleanup: "failed" });
    assert.equal(signal.aborted, true); await delay(80);
    assert.deepEqual((await retained()).cleanup, ["failed"]); assert.equal(cleanupCalls, 1);
  });

  await scenario("failed revoke audit rolls back tombstone and fence; cleanup is never called", async () => {
    const input = await fixture.reset();
    fixture.state.onSql = async (sql, raw) => {
      if (sql.startsWith("INSERT INTO imulab_private.identity_audit")) await raw.query(
        "DO $$ BEGIN RAISE EXCEPTION 'synthetic audit rejection' USING ERRCODE='23514'; END $$");
    };
    await assert.rejects(lifecycle().logout(input.request), unavailable);
    const state = await retained();
    assert.equal(state.session.revoked_at, null); assert.equal(state.revision, 1);
    assert.deepEqual(state.identity, []); assert.equal(cleanupCalls, 0);
  });

  await scenario("confirmed serialization retry repeats fresh verification, never provider cleanup", async () => {
    const input = await fixture.reset(); await empty();
    let rejected = false;
    fixture.state.onSql = async (sql, raw) => {
      if (!rejected && sql.startsWith("INSERT INTO imulab_private.identity_audit")) {
        rejected = true;
        await raw.query("DO $$ BEGIN RAISE EXCEPTION 'synthetic serialization' USING ERRCODE='40001'; END $$");
      }
    };
    await lifecycle().activate(input.request);
    assert.deepEqual(fixture.state.calls.filter(call => call.action === "activation-initial").map(call => call.attempt), [1, 2]);
    assert.deepEqual((await retained()).identity, ["session_activated"]);
    assert.equal(cleanupCalls, 0);
  });

  await scenario("persistent confirmed conflicts stop after three fully rolled-back attempts", async () => {
    const input = await fixture.reset(); await empty();
    fixture.state.onSql = async (sql, raw) => {
      if (sql.startsWith("INSERT INTO imulab_private.identity_audit")) await raw.query(
        "DO $$ BEGIN RAISE EXCEPTION 'synthetic serialization' USING ERRCODE='40001'; END $$");
    };
    await assert.rejects(lifecycle().activate(input.request), { code: "TRANSACTION_CONFLICT", status: 503 });
    assert.deepEqual(fixture.state.calls.filter(call => call.action === "activation-initial").map(call => call.attempt), [1, 2, 3]);
    assert.equal((await retained()).session, undefined); assert.equal(fixture.state.commits, 0);
  });

  await scenario("uncertain activation COMMIT keeps one durable activation without blind retry", async () => {
    const input = await fixture.reset(); await empty();
    fixture.state.afterSql = async sql => { if (sql === "COMMIT") throw new Error("PRIVATE_LOST_ACK"); };
    await assert.rejects(lifecycle().activate(input.request), { code: "COMMIT_OUTCOME_UNKNOWN", status: 503 });
    assert.equal(fixture.state.commits, 1);
    assert.deepEqual((await retained()).identity, ["session_activated"]);
    fixture.state.afterSql = null;
    assert.equal((await lifecycle().activate(input.request)).active, true);
    assert.equal(fixture.state.commits, 1);
  });

  await scenario("uncertain cleanup-receipt COMMIT does not retry the network effect", async () => {
    const input = await fixture.reset();
    fixture.state.afterSql = async sql => {
      if (sql === "COMMIT" && fixture.state.commits === 2) throw new Error("PRIVATE_LOST_ACK");
    };
    await assert.rejects(lifecycle().logout(input.request), { code: "COMMIT_OUTCOME_UNKNOWN", status: 503 });
    assert.equal(fixture.state.commits, 2); assert.equal(cleanupCalls, 1);
    assert.deepEqual((await retained()).cleanup, ["succeeded"]);
    fixture.state.afterSql = null;
    assert.deepEqual(await lifecycle().logout(input.request), { revoked: true, cleanup: "not_attempted" });
    assert.equal(cleanupCalls, 1);
  });

  await scenario("terminal-audit failure cannot commit denied business and reports unavailable", async () => {
    const input = await fixture.reset();
    fixture.state.onProvider = async (token, { action }) => action === "final-commit" ? { status: "invalid" } : undefined;
    fixture.state.onSql = async (sql, raw) => {
      if (sql.startsWith("INSERT INTO imulab_private.identity_audit")) await raw.query(
        "DO $$ BEGIN RAISE EXCEPTION 'synthetic audit rejection' USING ERRCODE='23514'; END $$");
    };
    await assert.rejects(business(input), unavailable);
    const state = await retained();
    assert.equal(state.receipts, 0); assert.equal(state.audits, 0);
    assert.equal(state.session.revoked_at, null); assert.equal(state.revision, 1);
  });

  await scenario("uncertain logout COMMIT never reports known success, retries or calls cleanup", async () => {
    const input = await fixture.reset();
    fixture.state.afterSql = async sql => { if (sql === "COMMIT") throw new Error("PRIVATE_LOST_ACK"); };
    await assert.rejects(lifecycle().logout(input.request), { code: "COMMIT_OUTCOME_UNKNOWN", status: 503 });
    assert.equal(fixture.state.commits, 1); assert.equal(cleanupCalls, 0);
    assert.equal((await retained()).session.revocation_reason, "logout");
    assert.deepEqual((await retained()).identity, ["session_revoked"]);
    fixture.state.afterSql = null;
    await assert.rejects(business(input), invalid);
    assert.deepEqual(await lifecycle().logout(input.request), { revoked: true, cleanup: "not_attempted" });
    assert.equal(cleanupCalls, 0);
  });

  await scenario("business admission before logout completes before the contending revoke", async () => {
    const input = await fixture.reset();
    const reached = Promise.withResolvers(); const release = Promise.withResolvers();
    fixture.state.onProvider = async (token, { action }) => {
      if (action === "final-commit") { reached.resolve(); await release.promise; }
    };
    const admitted = business(input); await reached.promise;
    const loggedOut = lifecycle().logout(input.request);
    await delay(25); assert.equal(cleanupCalls, 0); release.resolve();
    assert.deepEqual(await admitted, { value: "protected" });
    assert.deepEqual(await loggedOut, { revoked: true, cleanup: "succeeded" });
    assert.equal((await retained()).receipts, 1);
  });

  await scenario("logout before business admission fences out protected work", async () => {
    const input = await fixture.reset();
    const reached = Promise.withResolvers(); const release = Promise.withResolvers();
    fixture.state.afterSql = async sql => {
      if (sql.startsWith("INSERT INTO imulab_private.identity_audit")) { reached.resolve(); await release.promise; }
    };
    const loggedOut = lifecycle().logout(input.request); await reached.promise;
    let workCalls = 0;
    const denied = assert.rejects(fixture.authority().withTransaction(input.request, input.operation, async () => {
      workCalls += 1; return { unsafe: true };
    }), invalid);
    await delay(25); release.resolve();
    await loggedOut; await denied;
    assert.equal(workCalls, 0); assert.equal((await retained()).receipts, 0);
  });
});
