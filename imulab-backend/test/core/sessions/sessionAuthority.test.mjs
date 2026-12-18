import { networkAttempts } from "../platform-e1/boundary-candidate/local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createRepository } from "../../../src/persistence/repository.mjs";
import { RepositoryError } from "../../../src/persistence/errors.mjs";
import { createSessionAuthority } from "../../../src/auth/sessionAuthority.mjs";
import { verifyProbeJwt } from "../platform-e1/probe.mjs";
import { authorityFixture } from "./authority-fixture.mjs";

const read = async transaction => ({ value: (await transaction.read("users", "record-a")).data.value });
const marker = "SYNTHETIC_PRIVATE_FAILURE";
test("inactive session authority: focused real SQL composition risks", { timeout: 60000 }, async suite => {
  const fixture = await authorityFixture();
  suite.after(async () => {
    await fixture.database.dispose();
    assert.equal(existsSync(fixture.database.directory), false);
    assert.deepEqual(networkAttempts, []);
    suite.diagnostic("PostgreSQL 17.6 cluster/socket removed; zero external network attempts");
  });
  assert.equal((await fixture.admin.query("SHOW server_version_num")).rows[0].server_version_num, "170006");
  const run = (input, patch, work = read) => fixture.authority(patch).withTransaction(input.request, input.operation, work);
  const unchanged = async input => {
    const retained = await fixture.retained();
    assert.equal(retained.receipts, 0);
    assert.equal(retained.audits, 0);
    assert.equal(retained.session.last_activity_at.getTime(), input.activity);
  };
  const scenario = (name, work) => suite.test(name, async () => {
    await work();
    assert.equal((await fixture.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
  });

  await scenario("positive: final fresh same-token check follows both writes, no credential serialization", async () => {
    const input = await fixture.reset();
    const clone = globalThis.structuredClone;
    globalThis.structuredClone = value => {
      assert.equal(JSON.stringify(value).includes(input.request.token), false);
      return clone(value);
    };
    fixture.state.onProvider = async (token, { action }) => {
      if (action === "final-commit") {
        assert.ok(fixture.state.sql.some(entry => entry.sql.startsWith("INSERT INTO imulab_private.operations")));
        assert.ok(fixture.state.sql.some(entry => entry.sql.startsWith("INSERT INTO imulab_private.audit")));
      }
    };
    try { assert.deepEqual(await run(input), { value: "protected" }); }
    finally { globalThis.structuredClone = clone; }
    assert.deepEqual(fixture.state.calls.map(call => call.action), ["initial", "begin", "read", "commit", "final-commit"]);
    assert.ok(fixture.state.calls.every(call => call.token === input.request.token));
    assert.equal(JSON.stringify(fixture.state.sql).includes(input.request.token), false);
    const retained = await fixture.retained();
    assert.equal(retained.receipts, 1); assert.equal(retained.audits, 1);
    assert.ok(retained.session.last_activity_at.getTime() > input.activity);
    assert.equal(fixture.state.commits, 1);
  });

  for (const [table, limit] of [["operations", "absolute"], ["audit", "idle"], ["audit", "token"]]) {
    await scenario(`expiry during ${table} SQL retains ${limit} deadline, rolls back before COMMIT`, async () => {
      const now = await fixture.now();
      const deadline = limit === "token" ? Math.floor(now / 1000) * 1000 + 2000 : now + 400;
      const input = await fixture.reset(limit === "absolute" ? { started: deadline - 43200000, activity: now - 1000 }
        : limit === "idle" ? { started: now - 1800000, activity: deadline - 1800000 } : { expires: deadline });
      fixture.state.afterSql = async (sql, raw) => {
        if (sql.startsWith(`INSERT INTO imulab_private.${table}`)) await raw.query(
          "SELECT pg_sleep(greatest(0,($1::numeric-floor(extract(epoch FROM clock_timestamp())*1000))/1000)+0.02)", [deadline]);
      };
      await assert.rejects(run(input), { code: "INVALID_CREDENTIAL", status: 401 });
      assert.equal(fixture.state.commits, limit === "token" ? 0 : 1);
      assert.equal((await fixture.retained()).session.revocation_reason, limit === "token" ? null : "expired");
      await unchanged(input);
    });
  }

  for (const status of ["invalid", "unknown"]) {
    await scenario(`final online ${status} preserves known pre-dispatch classification`, async () => {
      const input = await fixture.reset();
      fixture.state.onProvider = async (token, { action }) => action === "final-commit" ? { status } : undefined;
      await assert.rejects(run(input), { code: status === "invalid" ? "INVALID_CREDENTIAL" : "AUTHENTICATION_UNAVAILABLE",
        status: status === "invalid" ? 401 : 503 });
      assert.equal(fixture.state.commits, status === "invalid" ? 1 : 0);
      assert.equal((await fixture.retained()).session.revocation_reason, status === "invalid" ? "provider_revoked" : null);
      await unchanged(input);
    });
  }

  await scenario("actual 40001 during audit retries with fresh same-token authority", async () => {
    const input = await fixture.reset();
    let injected = false;
    fixture.state.onSql = async (sql, raw) => {
      if (!injected && sql.startsWith("INSERT INTO imulab_private.audit")) {
        injected = true;
        await raw.query("DO $$ BEGIN RAISE EXCEPTION 'synthetic serialization' USING ERRCODE='40001'; END $$");
      }
    };
    await run(input);
    assert.deepEqual(fixture.state.calls.filter(call => call.action === "initial").map(call => call.attempt), [1, 2]);
    assert.ok(fixture.state.calls.every(call => call.token === input.request.token));
    assert.equal((await fixture.retained()).receipts, 1);
    assert.equal(fixture.state.commits, 1);
  });

  await scenario("lost actual COMMIT acknowledgement remains unknown, never retried", async () => {
    const input = await fixture.reset();
    fixture.state.afterSql = async sql => { if (sql === "COMMIT") throw new Error(marker); };
    await assert.rejects(run(input), { code: "COMMIT_OUTCOME_UNKNOWN", status: 503 });
    assert.equal((await fixture.retained()).receipts, 1);
    assert.equal(fixture.state.commits, 1);
    assert.equal(fixture.state.calls.filter(call => call.action === "initial").length, 1);
  });

  await scenario("cancellation during final provider wait discards SQL and ignores late allow", async () => {
    const input = await fixture.reset();
    const controller = new AbortController(); input.request.signal = controller.signal;
    fixture.state.onProvider = async (token, { action, signal }) => {
      if (action === "final-commit") {
        controller.abort(); await delay(20); assert.equal(signal.aborted, true);
        return { status: "valid", subject: fixture.subject };
      }
    };
    await assert.rejects(run(input), error => error.status === 503 && error.code !== "COMMIT_OUTCOME_UNKNOWN");
    await delay(30);
    assert.ok(fixture.state.releases.includes(true));
    assert.equal(fixture.state.commits, 0); await unchanged(input);
  });

  await scenario("provider timeout aborts its signal, rolls back and cannot use late reply", async () => {
    const input = await fixture.reset();
    let observedAbort = false;
    fixture.state.onProvider = async (token, { action, signal }) => {
      if (action === "final-commit") { await delay(40); observedAbort = signal.aborted; return { status: "valid", subject: fixture.subject }; }
    };
    await assert.rejects(run(input, { budgets: { requestMs: 3000, poolMs: 500, authMs: 15, sqlMs: 1000 } }), { status: 503 });
    await delay(50); assert.equal(observedAbort, true);
    assert.equal(fixture.state.commits, 0); await unchanged(input);
  });

  await scenario("late pool acquisition is discarded without starting SQL", async () => {
    const input = await fixture.reset();
    fixture.state.onConnect = () => delay(30);
    await assert.rejects(run(input, { budgets: { requestMs: 3000, poolMs: 5, authMs: 100, sqlMs: 1000 } }), { status: 503 });
    await delay(45);
    assert.deepEqual(fixture.state.releases, [true]);
    assert.equal(fixture.state.sql.length, 0); await unchanged(input);
  });

  await scenario("bounded SQL timeout discards the connection and rolls back provisional receipts", async () => {
    const input = await fixture.reset();
    fixture.state.afterSql = async (sql, raw) => {
      if (sql.startsWith("INSERT INTO imulab_private.operations")) await raw.query("SELECT pg_sleep(0.15)");
    };
    await assert.rejects(run(input, { budgets: { requestMs: 3000, poolMs: 500, authMs: 500, sqlMs: 40 } }),
      error => error.status === 503 && error.code !== "COMMIT_OUTCOME_UNKNOWN");
    await delay(40);
    assert.ok(fixture.state.releases.includes(true));
    assert.equal(fixture.state.commits, 0); await unchanged(input);
  });

  await scenario("Auth wait uses its explicit budget, not the shorter SQL statement budget", async () => {
    const input = await fixture.reset();
    fixture.state.onProvider = async (token, { action }) => { if (action === "final-commit") await delay(60); };
    await run(input, { budgets: { requestMs: 3000, poolMs: 500, authMs: 200, sqlMs: 40 } });
    assert.equal((await fixture.retained()).receipts, 1);
  });

  await scenario("expiry during activity UPDATE retains the original idle deadline and rolls back renewal", async () => {
    const now = await fixture.now();
    const deadline = now + 400;
    const input = await fixture.reset({ started: now - 1800000, activity: deadline - 1800000 });
    fixture.state.afterSql = async (sql, raw) => {
      if (sql.startsWith("UPDATE imulab_private.identity_sessions SET last_activity_at")) await raw.query(
        "SELECT pg_sleep(greatest(0,($1::numeric-floor(extract(epoch FROM clock_timestamp())*1000))/1000)+0.02)", [deadline]);
    };
    await assert.rejects(run(input), { code: "INVALID_CREDENTIAL", status: 401 });
    assert.equal(fixture.state.commits, 1); await unchanged(input);
    assert.equal((await fixture.retained()).session.revocation_reason, "expired");
  });

  await scenario("40001 inside final callback retries with fresh authority, not unknown COMMIT", async () => {
    const input = await fixture.reset();
    let injected = false;
    fixture.state.onSql = async (sql, raw) => {
      if (!injected && sql.startsWith("UPDATE imulab_private.identity_sessions SET last_activity_at")) {
        injected = true;
        await raw.query("DO $$ BEGIN RAISE EXCEPTION 'synthetic final serialization' USING ERRCODE='40001'; END $$");
      }
    };
    await run(input);
    assert.deepEqual(fixture.state.calls.filter(call => call.action === "final-commit").map(call => call.attempt), [1, 2]);
    assert.equal(fixture.state.commits, 1);
    assert.equal((await fixture.retained()).receipts, 1);
  });

  await scenario("unknown policy codes cannot leak arbitrary private messages", async () => {
    const input = await fixture.reset();
    await assert.rejects(run(input, { policy: () => { throw new RepositoryError(marker); } }),
      error => error.code === "AUTHENTICATION_UNAVAILABLE" && error.status === 503 && !JSON.stringify(error).includes(marker));
    await unchanged(input);
  });

  for (const change of ["revoked", "anchor", "mapping", "fence", "capability", "environment"]) {
    await scenario(`current ${change} binding fails closed without session recreation`, async () => {
      const input = await fixture.reset();
      if (change === "revoked") await fixture.admin.query("UPDATE imulab_private.identity_sessions SET revoked_at=clock_timestamp(),revocation_reason='logout'");
      if (change === "anchor") input.request.token = fixture.signing.signToken({ ...fixture.signing.sampleClaims,
        iat: input.expires / 1000 - 900, exp: input.expires / 1000, imulab_session_started_ms: input.started - 1 });
      if (change === "mapping") await fixture.admin.query("TRUNCATE imulab_private.subject_mappings");
      if (change === "fence") await fixture.admin.query("UPDATE imulab_private.fences SET enabled=false WHERE id='identity:principal-a'");
      if (change === "capability") await fixture.admin.query("DELETE FROM imulab_private.identity_capabilities");
      if (change === "environment") input.request.environment = "other";
      await assert.rejects(run(input), error => [401, 403].includes(error.status));
      await unchanged(input);
    });
  }

  await scenario("verifier uncertainty remains safe503, no provider or protected effects", async () => {
    const input = await fixture.reset();
    fixture.state.onVerify = () => { throw new Error(marker); };
    await assert.rejects(run(input), error => error.status === 503 && !JSON.stringify(error).includes(marker));
    assert.equal(fixture.state.calls.length, 0); await unchanged(input);
  });

  await scenario("legacy repository callers without final callback retain success", async () => {
    const input = await fixture.reset();
    const context = { ...input.operation, environment: "synthetic", actorKind: "human", principalId: "principal-a", fenceIds: ["identity:principal-a"] };
    const repository = createRepository({ pool: fixture.pool, refreshContext: async () => context, authorize: async () => true });
    assert.deepEqual(await repository.withTransaction(null, read), { value: "protected" });
    assert.equal((await fixture.retained()).receipts, 1);
    assert.throws(() => createRepository({ pool: fixture.pool, refreshContext() {}, authorize() {}, beforeCommit: null }), { code: "AUTHORITY_BINDING_REQUIRED" });
  });

  await scenario("no guessed source, verifier or production budget defaults", async () => {
    await fixture.reset();
    assert.throws(() => createSessionAuthority({}), { status: 503 });
    assert.throws(() => fixture.authority({ budgets: undefined }), { status: 503 });
    assert.throws(() => fixture.authority({ source: { ...fixture.source, hookBodySha256: null } }), { status: 503 });
  });

  for (const ahead of [30000, 30001]) {
    await scenario(`existing future-iat allowance at ${ahead}ms, no expiry extension`, async () => {
      const issued = Math.ceil((await fixture.now()) / 1000) * 1000;
      const clock = issued - ahead;
      const input = await fixture.reset({ started: clock - 1000, expires: issued + 900000 });
      fixture.state.afterSql = async (sql, raw, result) => {
        if (sql.includes("AS now_ms")) result.rows[0].now_ms = String(clock);
      };
      fixture.state.onVerify = token => verifyProbeJwt(token, fixture.signing.publicJwks, fixture.subject, fixture.source.issuer, issued);
      if (ahead === 30000) {
        await run(input, { policy: details => {
          assert.equal(details.actor.sessionId, fixture.sessionId);
          assert.equal(details.actor.authenticatedAt, new Date(input.started).toISOString());
          assert.equal(details.actor.expiresAt, new Date(input.expires).toISOString());
          return fixture.policy(details);
        } });
      } else {
        await assert.rejects(run(input), { code: "INVALID_CREDENTIAL", status: 401 });
        await unchanged(input);
      }
    });
  }

  await scenario("authorized replay rechecks policy and authority without repeating work or activity", async () => {
    const input = await fixture.reset();
    let workCalls = 0;
    const work = async transaction => { workCalls += 1; return read(transaction); };
    await run(input, undefined, work);
    const first = await fixture.retained();
    assert.deepEqual(await run(input, undefined, work), { value: "protected" });
    assert.equal(workCalls, 1);
    assert.equal(fixture.state.calls.at(-1).action, "replay");
    const replayed = await fixture.retained();
    assert.equal(replayed.receipts, 1); assert.equal(replayed.audits, 1);
    assert.equal(replayed.session.last_activity_at.getTime(), first.session.last_activity_at.getTime());
    assert.equal(fixture.state.commits, 1);
  });

  for (const fault of ["revoked", "expired", "assignment"]) {
    await scenario(`${fault} replay cannot return stored result or renew activity`, async () => {
      const input = await fixture.reset();
      await run(input);
      const first = await fixture.retained();
      if (fault === "revoked") await fixture.admin.query("UPDATE imulab_private.identity_sessions SET revoked_at=clock_timestamp(),revocation_reason='logout'");
      if (fault === "assignment") await fixture.admin.query("DELETE FROM imulab_private.identity_assignments");
      if (fault === "expired") fixture.state.afterSql = async (sql, raw, result) => {
        if (sql.includes("AS now_ms")) result.rows[0].now_ms = String(input.expires);
      };
      await assert.rejects(run(input, undefined, () => { assert.fail("replay must not repeat work"); }), { status: fault === "assignment" ? 403 : 401 });
      const replayed = await fixture.retained();
      assert.equal(replayed.receipts, 1); assert.equal(replayed.audits, 1);
      assert.equal(replayed.session.last_activity_at.getTime(), first.session.last_activity_at.getTime());
      assert.equal(fixture.state.commits, 1);
    });
  }
});
