import { networkAttempts } from "./local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createFixture } from "./fixture.mjs";

const read = (transaction) => transaction.read("users", "record-a");
const valid = (fixture) => ({ status: "valid", subject: fixture.subject, sessionId: fixture.sessionId });

test("LOCAL boundary candidate: four evidence groups on real PostgreSQL", { timeout: 60000 }, async (suite) => {
  const fixture = await createFixture();
  suite.after(async () => {
    await fixture.database.dispose();
    assert.equal(existsSync(fixture.database.directory), false);
    assert.deepEqual(networkAttempts, []);
    suite.diagnostic("CLEANUP: cluster directory/socket removed; no external network attempts");
  });
  const version = (await fixture.admin.query("SHOW server_version_num")).rows[0].server_version_num;
  assert.equal(version, "170006");
  assert.equal((await fixture.admin.query("SHOW listen_addresses")).rows[0].listen_addresses, "");
  assert.equal((await fixture.admin.query("SHOW unix_socket_permissions")).rows[0].unix_socket_permissions, "0700");
  suite.diagnostic(`ACTUAL SQL: ${fixture.database.version}; SERIALIZABLE; private Unix socket only`);
  const scenario = (group, name, work) => group.test(name, async () => {
    const input = await fixture.reset();
    await work(input);
    assert.equal((await fixture.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
  });
  const mutateRecord = () => fixture.admin.query("UPDATE imulab_private.users SET revision=revision+1, data=data || '{\"concurrent\":true}'::jsonb WHERE id='record-a'");
  const waitForLock = async () => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const waiting = (await fixture.admin.query("SELECT count(*)::int AS count FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rows[0].count;
      if (waiting > 0) return;
      await delay(2);
    }
    assert.fail("synthetic lock-wait barrier was not reached");
  };
  const prepareDispatch = async (input) => fixture.candidate()(input, async (transaction) => {
    await transaction.enqueue({ id: "dispatch-a", intent: { synthetic: true } });
    return transaction.claim({ id: "dispatch-a", workerId: "worker-a" });
  });
  const dispatchState = async () => (await fixture.admin.query("SELECT state FROM imulab_private.outbox WHERE id='dispatch-a'")).rows[0].state;

  await suite.test("1. actual bridge/online snapshot ordering and same-token retry", async (group) => {
    for (const mode of ["bridge", "online"]) {
      for (const schedule of ["positive", "beforeSnapshot", "afterSnapshot", "afterCheck"]) {
        await scenario(group, `${mode}: ${schedule}`, async (input) => {
          let loggedOut = false;
          const run = fixture.candidate({ mode, barrier: async (name, details) => {
            if (!loggedOut && (name === schedule || (schedule === "afterCheck" && name === "afterObservation" && details.action === "commit"))) {
              loggedOut = true;
              await fixture.logout();
            }
          } });
          const denied = schedule === "beforeSnapshot" || (mode === "online" && schedule === "afterSnapshot");
          if (denied) await assert.rejects(run(input, read), { status: 401 });
          else assert.equal((await run(input, read)).data.value, "synthetic-protected");
          assert.equal(await fixture.effectCount(), denied ? 0 : 1);
          assert.ok(fixture.calls.length > 0);
          assert.ok(fixture.calls.every((call) => call.token === input.token));
          if (schedule !== "positive") {
            assert.equal(loggedOut, true);
            assert.deepEqual(await fixture.provider.check(input.token, { action: "independent" }), { status: "invalid" });
          }
        });
      }
    }
    for (const logoutOnRetry of [false, true]) {
      await scenario(group, `real 40001 after online allow; retry logout=${logoutOnRetry}`, async (input) => {
        const conflicts = [];
        const run = fixture.candidate({ barrier: async (name, { action, attempt, code }) => {
          if (name === "serializationFailure") conflicts.push(code);
          if (name === "afterObservation" && action === "begin" && attempt === 1) {
            await mutateRecord();
            if (logoutOnRetry) await fixture.logout();
          }
        } });
        if (logoutOnRetry) await assert.rejects(run(input, read), { status: 401 });
        else await run(input, read);
        assert.deepEqual(fixture.calls.filter((call) => call.action === "initial").map((call) => call.attempt), [1, 2]);
        assert.deepEqual(conflicts, ["40001"]);
        assert.ok(fixture.calls.every((call) => call.token === input.token));
        assert.equal(await fixture.effectCount(), logoutOnRetry ? 0 : 1);
      });
    }
    await scenario(group, "fresh check at every protected boundary; protected replay remains held", async (input) => {
      const run = fixture.candidate();
      await run(input, async (transaction) => {
        await read(transaction);
        await transaction.insert("users", { id: "new-a", value: "synthetic" });
        await transaction.enqueue({ id: "dispatch-a", intent: { synthetic: true } });
        const claim = await transaction.claim({ id: "dispatch-a", workerId: "worker-a" });
        await transaction.admit({ id: claim.id, workerId: "worker-a", fence: claim.fence });
        await transaction.complete({ id: claim.id, workerId: "worker-a", fence: claim.fence });
        return { safe: true };
      });
      assert.deepEqual(fixture.calls.map((call) => call.action), ["initial", "begin", "read", "insert", "enqueue", "claim", "dispatch_started", "publication", "commit"]);
      await assert.rejects(run(input, () => { throw new Error("replay must not rerun work"); }), { status: 403 });
      assert.equal(fixture.calls.at(-1).action, "replay");
      assert.ok(fixture.calls.every((call) => call.token === input.token));
      assert.equal(await fixture.effectCount(), 1);
    });
    await scenario(group, "logout after read check is denied at next write, not cached", async (input) => {
      const run = fixture.candidate({ barrier: async (name, { action }) => {
        if (name === "afterObservation" && action === "read") await fixture.logout();
      } });
      await assert.rejects(run(input, async (transaction) => {
        await read(transaction);
        await transaction.insert("users", { id: "new-a" });
        return { protected: true };
      }), { status: 401 });
      assert.equal(await fixture.effectCount(), 0);
    });
  });

  await suite.test("2. SQL fences, tombstones, durable admission and trusted age", async (group) => {
    for (const field of ["enabled", "capability", "assignment"]) {
      await scenario(group, `SQL principal ${field} denial`, async (input) => {
        await fixture.admin.query(`UPDATE boundary_candidate.principals SET ${field}=false`);
        await assert.rejects(fixture.candidate()(input, read), { status: 403 });
        assert.equal(await fixture.effectCount(), 0);
      });
    }
    for (const fence of ["principal-a", "worker-a"]) {
      await scenario(group, `${fence} fence remains authoritative`, async (input) => {
        await fixture.admin.query("UPDATE imulab_private.fences SET enabled=false WHERE id=$1", [fence]);
        await assert.rejects(fixture.candidate()(input, read), { status: 403 });
        assert.equal(await fixture.effectCount(), 0);
      });
    }
    await scenario(group, "concurrent authorization fence change forces fresh SQL attempt", async (input) => {
      const run = fixture.candidate({ barrier: async (name, { attempt }) => {
        if (name === "afterSnapshot" && attempt === 1) await fixture.admin.query(`BEGIN;
          UPDATE imulab_private.fences SET revision=revision+1 WHERE id='principal-a';
          UPDATE boundary_candidate.principals SET capability=false; COMMIT`);
      } });
      await assert.rejects(run(input, read), { status: 403 });
      assert.deepEqual(fixture.calls.filter((call) => call.action === "initial").map((call) => call.attempt), [1, 2]);
      assert.equal(await fixture.effectCount(), 0);
    });
    for (const state of ["revoked", "expired"]) {
      await scenario(group, `${state} tombstone survives refresh/activation`, async () => {
        await fixture.revoke(state);
        fixture.state.now += 1000;
        const token = await fixture.issue();
        await fixture.activate(token);
        await assert.rejects(fixture.candidate()(fixture.input(token), read), { status: 401 });
        assert.equal((await fixture.admin.query("SELECT state FROM boundary_candidate.sessions")).rows[0].state, state);
      });
    }
    for (const age of ["jwt", "idle", "absolute"]) {
      for (const equality of [false, true]) {
        await scenario(group, `${age} expiry equality=${equality}`, async (input) => {
          const duration = { jwt: 900000, idle: 1800000, absolute: 43200000 }[age];
          fixture.state.now = fixture.state.started + duration - (equality ? 0 : 1);
          if (age !== "jwt") input.token = await fixture.issue();
          if (age === "absolute") await fixture.admin.query("UPDATE boundary_candidate.sessions SET activity_ms=$1", [fixture.state.now]);
          if (equality) await assert.rejects(fixture.candidate()(input, read), { status: 401 });
          else await fixture.candidate()(input, read);
          assert.equal(await fixture.effectCount(), equality ? 0 : 1);
        });
      }
    }
    for (const age of ["jwt", "idle", "absolute"]) {
      await scenario(group, `provider latency crossing ${age} expiry cannot extend access`, async (input) => {
        const duration = { jwt: 900000, idle: 1800000, absolute: 43200000 }[age];
        fixture.state.now = fixture.state.started + duration - 1;
        if (age !== "jwt") input.token = await fixture.issue();
        if (age === "absolute") await fixture.admin.query("UPDATE boundary_candidate.sessions SET activity_ms=$1", [fixture.state.now]);
        fixture.state.intercept = async (token, { action }) => {
          if (action === "read") fixture.state.now += 1;
          return valid(fixture);
        };
        await assert.rejects(fixture.candidate()(input, read), { status: 401 });
        assert.equal(await fixture.effectCount(), 0);
      });
      await scenario(group, `SQL completion crossing ${age} expiry rolls back before COMMIT`, async (input) => {
        const duration = { jwt: 900000, idle: 1800000, absolute: 43200000 }[age];
        fixture.state.now = fixture.state.started + duration - 1;
        if (age !== "jwt") input.token = await fixture.issue();
        if (age === "absolute") await fixture.admin.query("UPDATE boundary_candidate.sessions SET activity_ms=$1", [fixture.state.now]);
        const run = fixture.candidate({ barrier: (name) => {
          if (name === "beforeCommit") fixture.state.now += 1;
        } });
        await assert.rejects(run(input, read), { status: 401 });
        await delay(10);
        assert.equal(await fixture.effectCount(), 0);
      });
    }
    await scenario(group, "delayed first use and refresh do not reset initial activity", async () => {
      await fixture.admin.query("DELETE FROM boundary_candidate.sessions");
      fixture.state.now += 1800000;
      const token = await fixture.issue();
      await fixture.activate(token);
      await assert.rejects(fixture.candidate()(fixture.input(token), read), { status: 401 });
      const row = (await fixture.admin.query("SELECT started_ms,activity_ms FROM boundary_candidate.sessions")).rows[0];
      assert.equal(Number(row.started_ms), fixture.state.started);
      assert.equal(Number(row.activity_ms), fixture.state.started);
    });
    for (const revokeFirst of [true, false]) {
      await scenario(group, `durable admission ordering: revoke first=${revokeFirst}`, async (input) => {
        const claim = await prepareDispatch(input);
        const admissionInput = fixture.input(input.token);
        const admit = () => fixture.candidate()(admissionInput, async (transaction) => {
          await transaction.admit({ id: claim.id, workerId: "worker-a", fence: claim.fence });
          return { admitted: true };
        });
        let admittedSends = 0;
        if (revokeFirst) { await fixture.revoke(); await assert.rejects(admit(), { status: 401 }); }
        else {
          await admit();
          await fixture.revoke();
          admittedSends += 1;
        }
        await assert.rejects(fixture.candidate()(fixture.input(input.token), async (transaction) => {
          await transaction.complete({ id: claim.id, workerId: "worker-a", fence: claim.fence });
          return { published: true };
        }), { status: 401 });
        await assert.rejects(fixture.candidate()(admissionInput, read), { status: 401 });
        assert.equal(admittedSends, revokeFirst ? 0 : 1);
        assert.equal(await dispatchState(), revokeFirst ? "claimed" : "dispatch_started");
      });
    }
    await scenario(group, "expired admitted lease requires reconciliation; stale worker cannot publish", async (input) => {
      const claim = await prepareDispatch(input);
      await fixture.candidate()(fixture.input(input.token), async (transaction) => {
        await transaction.admit({ id: claim.id, workerId: "worker-a", fence: claim.fence }); return null;
      });
      await fixture.admin.query("UPDATE imulab_private.outbox SET lease_until=clock_timestamp()-interval '1 second'");
      const recovered = await fixture.candidate()(fixture.input(input.token), (transaction) => transaction.claim({ id: claim.id, workerId: "worker-b" }));
      assert.equal(recovered.state, "reconciliation_required");
      assert.ok(Number(recovered.fence) > Number(claim.fence));
      for (const method of ["admit", "complete"]) await assert.rejects(fixture.candidate()(fixture.input(input.token), async (transaction) => {
        await transaction[method]({ id: claim.id, workerId: "worker-a", fence: claim.fence }); return null;
      }), { status: 403 });
      assert.equal(await dispatchState(), "reconciliation_required");
    });
    await scenario(group, "HTTP holding an identity fence delays revoke; admission commit remains the ordering point", async (input) => {
      const claim = await prepareDispatch(input);
      let revoke;
      fixture.state.intercept = async (token, { action }) => {
        if (action === "dispatch_started") {
          revoke = fixture.revoke();
          revoke.catch(() => {});
          await waitForLock();
        }
        return valid(fixture);
      };
      try {
        await fixture.candidate({ providerTimeoutMs: 500 })(fixture.input(input.token), async (transaction) => {
          await transaction.admit({ id: claim.id, workerId: "worker-a", fence: claim.fence }); return null;
        });
      } finally { if (revoke) await revoke; }
      assert.equal(await dispatchState(), "dispatch_started");
      await assert.rejects(fixture.candidate()(fixture.input(input.token), read), { status: 401 });
    });
  });

  await suite.test("3. bounded waits, uncertainty, rollback and no blind retry", async (group) => {
    const faults = {
      outage: () => { throw new Error("synthetic outage"); },
      malformed: () => ({}),
      wrongSubject: () => ({ ...valid(fixture), subject: "wrong" }),
      wrongSession: () => ({ ...valid(fixture), sessionId: "wrong" }),
      userOnly: () => ({ status: "valid", subject: fixture.subject }),
      invalid: () => ({ status: "invalid" }),
      timeout: () => new Promise(() => {}),
    };
    for (const [name, fault] of Object.entries(faults)) {
      await scenario(group, `provider ${name} denies and rolls back prior writes`, async (input) => {
        fixture.state.intercept = (token, details) => details.action === "read" ? fault() : valid(fixture);
        await assert.rejects(fixture.candidate()(input, async (transaction) => {
          await transaction.insert("users", { id: "uncommitted-a" });
          await transaction.enqueue({ id: "uncommitted-a", intent: { synthetic: true } });
          return read(transaction);
        }), { status: name === "invalid" ? 401 : 503 });
        assert.equal(await fixture.effectCount(), 0);
        assert.equal((await fixture.admin.query("SELECT count(*)::int AS count FROM imulab_private.users WHERE id='uncommitted-a'")).rows[0].count, 0);
        assert.equal((await fixture.admin.query("SELECT count(*)::int AS count FROM imulab_private.outbox")).rows[0].count, 0);
      });
    }
    await scenario(group, "late provider completion after abort cannot revive work", async (input) => {
      let complete;
      let signal;
      fixture.state.intercept = (token, details) => {
        if (details.action !== "read") return valid(fixture);
        signal = details.signal;
        return new Promise((resolve) => { complete = resolve; });
      };
      await assert.rejects(fixture.candidate()(input, read), { status: 503 });
      assert.equal(signal.aborted, true);
      complete(valid(fixture));
      await delay(10);
      assert.equal(await fixture.effectCount(), 0);
    });
    for (const fault of ["terminated", "rollback"]) {
      await scenario(group, `lost SQL transaction: ${fault}`, async (input) => {
        const run = fixture.candidate({ barrier: async (name, { action, raw }) => {
          if (name === "afterObservation" && action === "read") {
            if (fault === "terminated") await fixture.admin.query("SELECT pg_terminate_backend($1)", [raw.processID]);
            else await raw.query("ROLLBACK");
          }
        } });
        await assert.rejects(run(input, read), { status: 503 });
        assert.equal(await fixture.effectCount(), 0);
      });
    }
    await scenario(group, "transaction total deadline bounds a hung trusted-work callback", async (input) => {
      const began = performance.now();
      await assert.rejects(fixture.candidate({ totalTimeoutMs: 100 })(input, () => new Promise(() => {})), { status: 503 });
      assert.ok(performance.now() - began < 1000);
      await delay(15);
      assert.equal(await fixture.effectCount(), 0);
    });
    await scenario(group, "identity lock wait is bounded and cannot extend trusted token time", async (input) => {
      const blocker = await fixture.admin.connect();
      try {
        await blocker.query("BEGIN");
        await blocker.query("UPDATE imulab_private.fences SET revision=revision WHERE id='principal-a'");
        await assert.rejects(fixture.candidate({ totalTimeoutMs: 100 })(input, read), { status: 503 });
      } finally { await blocker.query("ROLLBACK"); blocker.release(); }
      await delay(15);
      assert.equal(await fixture.effectCount(), 0);
    });
    await scenario(group, "trusted time is re-read after a real fence wait", async (input) => {
      const blocker = await fixture.admin.connect();
      let operation;
      try {
        await blocker.query("BEGIN");
        await blocker.query("UPDATE imulab_private.fences SET revision=revision WHERE id='principal-a'");
        operation = fixture.candidate()(input, read);
        operation.catch(() => {});
        await waitForLock();
        fixture.state.now = fixture.state.started + 900000;
      } finally { await blocker.query("ROLLBACK"); blocker.release(); }
      await assert.rejects(operation, { status: 401 });
      assert.equal(await fixture.effectCount(), 0);
    });
    await scenario(group, "pool acquisition is bounded and a late checkout is discarded", async (input) => {
      const tiny = fixture.database.pool("core04_runtime", 1);
      const held = await tiny.connect();
      try { await assert.rejects(fixture.candidate({ pool: tiny, totalTimeoutMs: 100 })(input, read), { status: 503 }); }
      finally { held.release(); }
      await delay(15);
      assert.equal(tiny.totalCount, 0);
      await tiny.end();
      assert.equal(await fixture.effectCount(), 0);
    });
    await scenario(group, "at most three real serialization attempts with fresh same-token checks", async (input) => {
      const conflicts = [];
      const run = fixture.candidate({ barrier: async (name, { action, code }) => {
        if (name === "serializationFailure") conflicts.push(code);
        if (name === "afterObservation" && action === "begin") await mutateRecord();
      } });
      await assert.rejects(run(input, read), { status: 503, code: "TRANSACTION_CONFLICT" });
      assert.deepEqual(fixture.calls.filter((call) => call.action === "initial").map((call) => call.attempt), [1, 2, 3]);
      assert.deepEqual(conflicts, ["40001", "40001", "40001"]);
      assert.ok(fixture.calls.every((call) => call.token === input.token));
      assert.equal(await fixture.effectCount(), 0);
    });
    await scenario(group, "lost COMMIT acknowledgement retains durable identity without replay", async (input) => {
      const run = fixture.candidate({ barrier: (name) => {
        if (name === "afterCommit") throw new Error("synthetic lost COMMIT acknowledgement");
      } });
      await assert.rejects(run(input, read), { status: 503, code: "COMMIT_OUTCOME_UNKNOWN" });
      assert.equal(await fixture.effectCount(), 1);
      assert.equal(fixture.calls.filter((call) => call.action === "initial").length, 1);
      await assert.rejects(fixture.candidate()(input, read), { status: 403 });
      assert.equal(await fixture.effectCount(), 1);
    });
    await scenario(group, "initial signature, issuer, AAL and provider checks remain mandatory", async (input) => {
      const claims = fixture.tokens.get(input.token);
      for (const patch of [{ iss: "https://wrong.invalid" }, { aal: "aal1" }]) {
        await assert.rejects(fixture.candidate()({ ...input, token: fixture.sign({ ...claims, ...patch }) }, read),
          { status: patch.aal ? 403 : 401 });
      }
      await assert.rejects(fixture.candidate()({ ...input, token: "invalid.jwt.signature" }, read), { status: 401 });
      fixture.state.intercept = () => ({ status: "invalid" });
      await assert.rejects(fixture.candidate()(input, read), { status: 401 });
      assert.equal(await fixture.effectCount(), 0);
    });
  });

  await suite.test("4. unproved invoker hook: local source, ACL, precision and continuity", async (group) => {
    await scenario(group, "invoker/owner/search path and runtime execution restrictions", async () => {
      const definition = (await fixture.admin.query(`SELECT prosecdef, proconfig, pg_get_userbyid(proowner) AS owner
        FROM pg_proc WHERE oid='boundary_candidate.custom_access_token_hook(jsonb)'::regprocedure`)).rows[0];
      assert.deepEqual(definition, { prosecdef: false, proconfig: ["search_path=pg_catalog"], owner: "boundary_hook_owner" });
      for (const role of ["core04_runtime", "core04_anon", "boundary_hook_owner"]) {
        const connection = fixture.database.pool(role);
        if (role === "boundary_hook_owner") {
          const client = await fixture.admin.connect();
          try {
            await client.query("SET ROLE boundary_hook_owner");
            await assert.rejects(fixture.hook({ user_id: fixture.subject, claims: fixture.claims() }, client), { code: "42501" });
          } finally { await client.query("RESET ROLE"); client.release(); }
        } else await assert.rejects(fixture.hook({ user_id: fixture.subject, claims: fixture.claims() }, connection), { code: "42501" });
      }
      await assert.rejects(fixture.runtime.query("SELECT * FROM auth.sessions"), { code: "42501" });
      assert.equal((await fixture.admin.query("SELECT has_schema_privilege('boundary_auth','boundary_candidate','CREATE') AS allowed")).rows[0].allowed, false);
    });
    await scenario(group, "standard claims unchanged; refresh/device/MFA and restart retain original source", async (input) => {
      const original = fixture.tokens.get(input.token).imulab_session_started_ms;
      for (const method of ["refresh-before-use", "refresh-after-use", "mfa-stepup"]) {
        const standard = fixture.claims({ amr: [{ method, timestamp: fixture.state.started / 1000 + 100 }], custom: { kept: true } });
        const event = { user_id: fixture.subject, claims: standard, authentication_method: method };
        const output = await fixture.hook(event);
        const { imulab_session_started_ms: start, ...unchanged } = output.claims;
        assert.deepEqual(unchanged, standard);
        assert.equal(output.authentication_method, method);
        assert.equal(start, original);
        if (method === "refresh-before-use") await fixture.candidate()(input, read);
      }
      const secondSession = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
      await fixture.admin.query("INSERT INTO auth.sessions VALUES ($1,$2,$3)", [secondSession, fixture.subject, new Date(original + 500)]);
      const second = await fixture.issue({ session_id: secondSession });
      assert.equal(fixture.tokens.get(second).imulab_session_started_ms, original + 500);
      assert.equal(fixture.tokens.get(await fixture.issue()).imulab_session_started_ms, original);
      await fixture.restart();
      assert.equal(fixture.tokens.get(await fixture.issue()).imulab_session_started_ms, original);
      const persisted = (await fixture.admin.query("SELECT started_ms FROM boundary_candidate.sessions")).rows[0];
      assert.equal(Number(persisted.started_ms), original);
    });
    await scenario(group, "same Auth transaction can see newly inserted source; rollback removes it", async () => {
      const client = await fixture.auth.connect();
      const session = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
      const event = { user_id: fixture.subject, claims: fixture.claims({ session_id: session }) };
      try {
        await client.query("BEGIN");
        await client.query("INSERT INTO auth.sessions VALUES ($1,$2,$3)", [session, fixture.subject, new Date(fixture.state.started)]);
        assert.equal((await fixture.hook(event, client)).claims.imulab_session_started_ms, fixture.state.started);
      } finally { await client.query("ROLLBACK"); client.release(); }
      await assert.rejects(fixture.hook(event), { code: "22023" });
    });
    for (const metadata of ["missing", "null", "mismatched", "infinite", "future", "negative"]) {
      await scenario(group, `fail closed on ${metadata} metadata`, async () => {
        if (metadata === "missing") await fixture.admin.query("DELETE FROM auth.sessions");
        else if (metadata === "mismatched") await fixture.admin.query("UPDATE auth.sessions SET user_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'");
        else {
          const timestamp = { null: null, infinite: "infinity", future: "2999-01-01", negative: "1969-01-01" }[metadata];
          await fixture.admin.query("UPDATE auth.sessions SET created_at=$1", [timestamp]);
        }
        await assert.rejects(fixture.hook({ user_id: fixture.subject, claims: fixture.claims() }), { code: "22023" });
      });
    }
    await scenario(group, "malformed event/binding/anchor denied; sub-millisecond precision rounds down", async () => {
      for (const event of [null, {}, { user_id: fixture.subject, claims: null },
        { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", claims: fixture.claims() },
        { user_id: fixture.subject, claims: fixture.claims({ session_id: "not-a-uuid" }) },
        { user_id: fixture.subject, claims: fixture.claims({ imulab_session_started_ms: fixture.state.started + 1 }) }]) {
        await assert.rejects(fixture.hook(event), { code: "22023" });
      }
      await fixture.admin.query("UPDATE auth.sessions SET created_at=created_at+interval '0.000999 seconds'");
      const output = await fixture.hook({ user_id: fixture.subject, claims: fixture.claims() });
      assert.equal(output.claims.imulab_session_started_ms, fixture.state.started);
    });
  });
});
