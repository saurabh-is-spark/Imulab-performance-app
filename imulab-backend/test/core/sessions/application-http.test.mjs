import { networkAttempts } from "./http-local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import net from "node:net";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { httpFixture } from "./application-http-fixture.mjs";
import { createApplicationServer } from "../../../src/application.mjs";
import { validateEnvironment } from "../../../src/env.mjs";
import { createSessionRoutes } from "../../../src/handlers/sessionHandlers.mjs";
import { createRequestHandler } from "../../../src/http.mjs";

function safe(response, status, code) {
  assert.equal(response.status, status, response.text);
  assert.equal(response.headers["cache-control"], "no-store");
  assert.match(response.headers["x-request-id"], /^[a-f0-9-]{36}$/);
  if (code) {
    assert.equal(response.body.error.code, code);
    assert.equal(response.body.error.requestId, response.headers["x-request-id"]);
  }
  for (const secret of ["SYNTHETIC_SECRET", "SYNTHETIC_TOKEN", "SYNTHETIC_PRIVATE_NOTE", "private@example.invalid", "Bearer "]) {
    assert.equal(response.text.includes(secret), false);
  }
}

test("real own-session HTTP with registered PostgreSQL and accepted provider adapter", { timeout: 60000 }, async suite => {
  const fixture = await httpFixture();
  const store = fixture.store;
  const session = async () => (await store.admin.query("SELECT * FROM imulab_private.identity_sessions ORDER BY session_id")).rows[0];
  const count = async table => (await store.admin.query(`SELECT count(*)::int AS count FROM imulab_private.${table}`)).rows[0].count;
  const seedHistory = async (started, activity) => {
    await store.admin.query(`INSERT INTO imulab_private.identity_sessions
      (environment,issuer,session_id,subject_id,provider_created_at,last_activity_at)
      VALUES ('synthetic',$1,$2,'principal-a',$3,$3)`, [store.source.issuer, store.sessionId, new Date(started)]);
    for (let cursor = started; cursor < activity;) {
      cursor = Math.min(activity, cursor + 1200000);
      await store.admin.query("UPDATE imulab_private.identity_sessions SET last_activity_at=$1", [new Date(cursor)]);
    }
  };
  const scenario = (name, work) => suite.test(name, async () => {
    const input = await fixture.reset();
    await work(input);
    assert.equal((await store.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    assert.deepEqual(networkAttempts, []);
    assert.equal(JSON.stringify(store.state.sql).includes(input.request.token), false);
  });
  suite.after(async () => {
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
    suite.diagnostic("PostgreSQL17.6 and private HTTP sockets removed; zero external network attempts; synthetic provider only");
  });

  await scenario("activation, safe projection, fresh GET, refresh and application/database reconstruction", async input => {
    let app = await fixture.open();
    const response = await app.request({ method: "POST", token: input.request.token, body: "{}" });
    safe(response, 200);
    assert.deepEqual(response.body.user, { id: "principal-a", role: "client", displayName: "Synthetic A", capabilities: [] });
    assert.deepEqual(Object.keys(response.body).sort(), ["expiresAt", "user"]);
    assert.equal(await count("identity_sessions"), 1);
    assert.equal((await session()).provider_created_at.getTime(), input.started);
    const before = store.state.calls.length;
    safe(await app.request({ token: input.request.token, headers: { "If-None-Match": "*", "If-Modified-Since": new Date().toUTCString() } }), 200);
    assert.ok(store.state.calls.length > before);
    await app.close();
    await store.restart();
    app = await fixture.open();
    safe(await app.request({ token: input.request.token }), 200);
    const issued = Math.floor(await store.now() / 1000) + 1;
    const refreshed = await store.token(input.started, { iat: issued, exp: issued + 900 });
    assert.notEqual(refreshed, input.request.token);
    safe(await app.request({ method: "POST", token: refreshed }), 200);
    assert.equal(await count("identity_sessions"), 1);
    assert.equal((await session()).provider_created_at.getTime(), input.started);
    assert.equal((await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.identity_audit WHERE action='session_activated'")).rows[0].count, 1);
    await app.close();
  });

  await scenario("A/B isolation, server roles/capabilities, no identity injection or response replay", async input => {
    const subject = randomUUID(); const approvalId = randomUUID(); const sessionId = randomUUID();
    await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)",
      [{ id: "principal-b", name: "Synthetic B", email: "private@example.invalid" }]);
    await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps
      (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
      VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`,
    [approvalId, store.source.issuer, subject]);
    await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
    const tokenB = await store.token(input.started, { sub: subject, session_id: sessionId });
    const app = await fixture.open();
    safe(await app.request({ method: "POST", token: input.request.token }), 200);
    const second = await app.request({ method: "POST", token: tokenB });
    safe(second, 200); assert.equal(second.body.user.id, "principal-b"); assert.equal(second.body.user.displayName, "Synthetic B");
    safe(await app.request({ method: "POST", token: input.request.token, body: '{"subjectId":"principal-b","role":"admin"}' }), 400, "VALIDATION_FAILED");
    safe(await app.request({ token: input.request.token, path: "/users/principal-b" }), 404, "NOT_FOUND");
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic','principal-a','presentation.only')");
    const own = await app.request({ token: input.request.token, headers: { "Idempotency-Key": "caller-replay" } });
    assert.deepEqual(own.body.user.capabilities, ["presentation.only"]);
    safe(await app.request({ method: "POST", path: "/auth/logout", token: input.request.token }), 200);
    safe(await app.request({ token: input.request.token, headers: { "Idempotency-Key": "caller-replay" } }), 401, "INVALID_CREDENTIAL");
    safe(await app.request({ token: tokenB }), 200);
    assert.equal((await store.admin.query("SELECT count(*)::int AS count FROM imulab_private.identity_sessions WHERE revoked_at IS NULL")).rows[0].count, 1);
    await app.close();
  });

  await scenario("strict bearer/body sources and bounds reject before SQL or provider work", async input => {
    const token = input.request.token;
    const cases = [
      [{}, 401], [{ headers: { Authorization: "Basic abc" } }, 401],
      [{ headers: { Authorization: `Bearer  ${token}` } }, 401],
      [{ headers: ["Authorization", `Bearer ${token}`, "authorization", `Bearer ${token}`] }, 401],
      [{ token, headers: { Cookie: "credential=conflict" } }, 401],
      [{ token, headers: { "X-Access-Token": "conflict" } }, 401],
      [{ token, path: `/auth/session?access_token=${token}` }, 401],
      [{ token, method: "POST", body: '{"token":"not-accepted"}' }, 400],
      [{ token, method: "POST", body: '{"capabilities":["admin.all"]}' }, 400],
      [{ token, method: "POST", body: "null" }, 400], [{ token, method: "POST", body: "[]" }, 400],
      [{ token, method: "POST", body: "{" }, 400],
      [{ token, method: "POST", body: " ".repeat(1025) }, 413],
      [{ token, method: "POST", body: "{}", headers: { "Content-Type": "text/plain" } }, 400],
      [{ token, method: "POST", body: "{}", headers: { "Content-Encoding": "gzip" } }, 400],
    ];
    const before = store.state.sql.length;
    for (const [request, status] of cases) {
      const app = await fixture.open();
      safe(await app.request(request), status);
      await app.close();
    }
    assert.equal(store.state.sql.length, before); assert.equal(store.state.calls.length, 0);
    assert.equal(await count("identity_sessions"), 0);
  });

  await scenario("deny-all unsupported dispatch, safe health/CORS, methods and bounded admission", async input => {
    // CORE-06: routes the prototype or client knows but the runtime has not accepted are classified unavailable
    // for every caller and method; anything unclassified is not found. Neither reaches a handler.
    for (const path of ["/auth/login", "/users", "/panels", "/partners/x/clients", "/clients/x/ai/qa", "/clients/x/wearables"]) {
      const app = await fixture.open();
      safe(await app.request({ path, method: "POST", token: input.request.token }), 503, "CAPABILITY_UNAVAILABLE");
      await app.close();
    }
    for (const path of ["/admin", "/integrations/lab/webhook", "/auth//session", "/auth/session/", "/auth/%73ession"]) {
      const app = await fixture.open();
      safe(await app.request({ path, method: "POST", token: input.request.token }), 404, "NOT_FOUND");
      await app.close();
    }
    const app = await fixture.open();
    const method = await app.request({ method: "PUT", token: input.request.token });
    safe(method, 405, "METHOD_NOT_ALLOWED"); assert.equal(method.headers.allow, "GET, POST");
    safe(await app.request({ path: "/health" }), 200);
    const preflight = await app.request({ method: "OPTIONS", headers: { Origin: "https://synthetic.invalid",
      "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "Authorization, Content-Type" } });
    safe(preflight, 204); assert.equal(preflight.headers["access-control-allow-origin"], "https://synthetic.invalid");
    safe(await app.request({ token: input.request.token, headers: { Origin: "https://unapproved.invalid" } }), 403, "FORBIDDEN");
    // The auth bucket holds 12; refused requests (the PUT above) no longer draw from it, so the 13th call trips it.
    let last;
    for (let index = 0; index < 13; index += 1) last = await app.request();
    safe(last, 429, "RATE_LIMITED"); assert.ok(Number(last.headers["retry-after"]) > 0);
    safe(await app.request({ path: "/health" }), 200);
    assert.equal(store.state.calls.length, 0);
    await app.close();
  });

  await scenario("forged, expired, unbound, substituted and provider-revoked credentials fail closed", async input => {
    const app = await fixture.open();
    safe(await app.request({ method: "POST", token: input.request.token }), 200);
    const segments = input.request.token.split(".");
    const claims = JSON.parse(Buffer.from(segments[1], "base64url"));
    const forged = [segments[0], Buffer.from(JSON.stringify({ ...claims, sub: randomUUID() })).toString("base64url"), segments[2]].join(".");
    const now = Math.floor(await store.now() / 1000);
    for (const token of [forged, await store.token(input.started, { iat: now - 901, exp: now - 1 }),
      await store.token(input.started, { sub: randomUUID() }), await store.token(input.started, { role: "admin" }),
      await store.token(input.started + 1), await store.token(input.started, { iss: "https://zyxwvutsrqponmlkjihg.supabase.co/auth/v1" })]) {
      safe(await app.request({ token }), 401, "INVALID_CREDENTIAL");
    }
    assert.equal((await session()).revoked_at, null);
    store.state.provider = (options, json) => json({ code: "session_not_found" }, 403);
    safe(await app.request({ token: input.request.token }), 401, "INVALID_CREDENTIAL");
    assert.equal((await session()).revocation_reason, "provider_revoked");
    store.state.provider = null;
    safe(await app.request({ token: input.request.token, method: "POST" }), 401, "INVALID_CREDENTIAL");
    await app.close();
  });

  for (const boundary of ["idle", "absolute"]) {
    await scenario(`${boundary} pre-renewal expiry projection and durable terminal denial`, async input => {
      const now = await store.now();
      const started = boundary === "idle" ? now - 3600000 : now - 43200000 + 10000;
      const activity = boundary === "idle" ? now - 1800000 + 10000 : now - 1000;
      await seedHistory(started, activity);
      const token = await store.token(started);
      const app = await fixture.open();
      const response = await app.request({ token });
      safe(response, 200);
      assert.equal(response.body.expiresAt, new Date(Math.min(started + 43200000, activity + 1800000)).toISOString());
      await app.close();
      await fixture.reset();
      const expiredStart = now - (boundary === "idle" ? 3600000 : 43200000);
      const expiredActivity = boundary === "idle" ? now - 1800000 : now - 1000;
      await seedHistory(expiredStart, expiredActivity);
      const expiredToken = await store.token(expiredStart);
      const fresh = await fixture.open();
      safe(await fresh.request({ token: expiredToken }), 401, "INVALID_CREDENTIAL");
      assert.equal((await session()).revocation_reason, "expired");
      assert.equal((await session()).last_activity_at.getTime(), expiredActivity);
      safe(await fresh.request({ method: "POST", token: expiredToken }), 401, "INVALID_CREDENTIAL");
      await fresh.close();
    });
  }

  await scenario("provider uncertainty and late revocation never emit a stale successful identity", async input => {
    const app = await fixture.open();
    safe(await app.request({ method: "POST", token: input.request.token }), 200);
    const activity = (await session()).last_activity_at.getTime();
    const receipts = await count("operations");
    store.state.provider = () => { throw new Error(input.request.token); };
    safe(await app.request({ token: input.request.token }), 503, "AUTHENTICATION_UNAVAILABLE");
    assert.equal((await session()).revoked_at, null);
    let checks = 0;
    store.state.provider = (options, json) => ++checks === 5 ? json({ code: "session_not_found" }, 403)
      : json({ id: store.subject, is_anonymous: false });
    safe(await app.request({ token: input.request.token }), 401, "INVALID_CREDENTIAL");
    assert.equal(checks, 5); assert.equal(await count("operations"), receipts);
    assert.equal((await session()).last_activity_at.getTime(), activity);
    assert.equal((await session()).revocation_reason, "provider_revoked");
    await app.close();
  });

  await scenario("database uncertainty and acknowledged-versus-unknown COMMIT remain safe 503", async input => {
    const app = await fixture.open();
    safe(await app.request({ method: "POST", token: input.request.token }), 200);
    store.state.beforeSql = () => { throw new Error(input.request.token); };
    safe(await app.request({ token: input.request.token }), 503);
    store.state.beforeSql = null;
    const receipts = await count("operations"); let commits = 0;
    store.state.afterSql = (kind, sql) => {
      if (sql === "COMMIT") { commits += 1; throw new Error(input.request.token); }
    };
    const unknown = await app.request({ token: input.request.token });
    safe(unknown, 503, "COMMIT_OUTCOME_UNKNOWN"); assert.equal(unknown.body.error.retryable, false);
    assert.equal(commits, 1); assert.equal(await count("operations"), receipts + 1);
    store.state.afterSql = null;
    await app.close();
  });

  await scenario("logout commits before provider cleanup, failed cleanup cannot reactivate or retry effects", async input => {
    const app = await fixture.open();
    safe(await app.request({ method: "POST", token: input.request.token }), 200);
    let cleanups = 0;
    store.state.cleanup = async () => {
      cleanups += 1; assert.equal((await session()).revocation_reason, "logout");
      throw new Error(input.request.token);
    };
    const logout = await app.request({ method: "POST", path: "/auth/logout", token: input.request.token });
    safe(logout, 200); assert.deepEqual(logout.body, { revoked: true, cleanup: "failed" });
    const repeated = await app.request({ method: "POST", path: "/auth/logout", token: input.request.token });
    safe(repeated, 200); assert.equal(repeated.body.cleanup, "not_attempted"); assert.equal(cleanups, 1);
    safe(await app.request({ token: input.request.token }), 401, "INVALID_CREDENTIAL");
    safe(await app.request({ token: input.request.token, method: "POST" }), 401, "INVALID_CREDENTIAL");
    assert.equal((await store.admin.query("SELECT state FROM imulab_private.identity_cleanup")).rows[0].state, "failed");
    await app.close();
  });

  await scenario("client cancellation reaches provider and rolls back provisional final activity", async input => {
    const app = await fixture.open();
    let reached; let aborted;
    const entered = new Promise(resolve => { reached = resolve; });
    const cancelled = new Promise(resolve => { aborted = resolve; });
    store.state.provider = options => new Promise(resolve => {
      options.signal.addEventListener("abort", () => { aborted(); resolve(new Response(null, { status: 503 })); }, { once: true });
      reached();
    });
    const pending = http.request({ socketPath: app.socketPath, path: "/auth/session", method: "POST",
      headers: { Authorization: `Bearer ${input.request.token}` }, agent: false });
    pending.on("error", () => {}); pending.end();
    await entered; pending.destroy(); await cancelled; await delay(30);
    assert.equal(await count("identity_sessions"), 0);
    store.state.provider = null;
    safe(await app.request({ method: "POST", token: input.request.token }), 200);
    const activity = (await session()).last_activity_at.getTime(); const receipts = await count("operations");
    let finalReached;
    const final = new Promise(resolve => { finalReached = resolve; });
    let outgoing;
    store.state.afterSql = async (kind, sql) => {
      if (sql.startsWith("UPDATE imulab_private.identity_sessions SET last_activity_at")) {
        outgoing.destroy(); finalReached(); await delay(30);
      }
    };
    outgoing = http.request({ socketPath: app.socketPath, path: "/auth/session", method: "GET",
      headers: { Authorization: `Bearer ${input.request.token}` }, agent: false });
    outgoing.on("error", () => {}); outgoing.end();
    await final; await delay(80);
    assert.equal(await count("operations"), receipts); assert.equal((await session()).last_activity_at.getTime(), activity);
    store.state.afterSql = null;
    await app.close();
  });

  await scenario("slow body and raw parse failures are bounded, redacted and noncacheable", async input => {
    const app = await fixture.open();
    const before = store.state.sql.length;
    const slow = await new Promise((resolve, reject) => {
      const outgoing = http.request({ socketPath: app.socketPath, path: "/auth/session", method: "POST", agent: false,
        headers: { Authorization: `Bearer ${input.request.token}`, "Content-Type": "application/json" } }, response => {
        response.resume(); response.on("end", () => { outgoing.destroy(); resolve(response.statusCode); });
      });
      outgoing.on("error", reject); outgoing.write("{");
    });
    assert.equal(slow, 400); assert.equal(store.state.sql.length, before);
    const raw = await new Promise((resolve, reject) => {
      const socket = net.connect(app.socketPath); const chunks = [];
      socket.on("connect", () => socket.write("GET /auth/session HTTP/1.1\r\nHost: local\r\nContent-Length: 1\r\nContent-Length: 2\r\n\r\n"));
      socket.on("data", chunk => chunks.push(chunk)); socket.on("end", () => resolve(Buffer.concat(chunks).toString())); socket.on("error", reject);
    });
    assert.match(raw, /^HTTP\/1.1 400/); assert.match(raw, /Cache-Control: no-store/); assert.match(raw, /X-Request-ID:/);
    await app.close();
  });

  await scenario("trusted composition rejects policy injection, source substitution and production startup", async input => {
    assert.throws(() => createApplicationServer({ session: { policies: {} } }), { code: "AUTHENTICATION_UNAVAILABLE" });
    assert.throws(() => createApplicationServer({ session: { source: { mode: "managed" } } }, { transport: store.transport }),
      { code: "AUTHENTICATION_UNAVAILABLE" });
    assert.throws(() => validateEnvironment({ IMULAB_RUNTIME_MODE: "production" }), /Production startup is unavailable/);
    const app = await fixture.open({ source: { ...store.source, host: "/private/tmp/wrong/sock" } });
    safe(await app.request({ token: input.request.token }), 503, "AUTHENTICATION_UNAVAILABLE");
    await app.close();
  });

  for (const outcome of ["success", "error"]) {
    await scenario(`HTTP deadline suppresses synchronous post-COMMIT ${outcome} after delayed body`, async input => {
      const activation = await fixture.open();
      safe(await activation.request({ method: "POST", token: input.request.token }), 200);
      await activation.close();
      const app = await fixture.open({ budgets: { requestMs: 500, poolMs: 400, sqlMs: 400, authMs: 400 } });
      const receipts = await count("operations");
      let commitAcknowledged = false;
      let stalledMs;
      store.state.afterSql = (kind, sql) => {
        if (kind !== "runtime" || sql !== "COMMIT") return;
        commitAcknowledged = true;
        const started = performance.now();
        while (performance.now() - started < 350) {}
        stalledMs = performance.now() - started;
        if (outcome === "error") throw new Error(input.request.token);
      };
      try {
        const started = performance.now();
        const response = await new Promise((resolve, reject) => {
          const outgoing = http.request({ socketPath: app.socketPath, path: "/auth/session", method: "GET", agent: false,
            headers: { Authorization: `Bearer ${input.request.token}`, "Content-Type": "application/json", "Content-Length": 2 } }, incoming => {
            const chunks = [];
            incoming.on("data", chunk => chunks.push(chunk)); incoming.on("error", reject);
            incoming.on("end", () => {
              const text = Buffer.concat(chunks).toString();
              resolve({ status: incoming.statusCode, headers: incoming.headers, text, body: JSON.parse(text) });
            });
          });
          outgoing.on("error", reject); outgoing.write("{");
          void delay(200).then(() => outgoing.end("}"));
        });
        const elapsedMs = performance.now() - started;
        assert.equal(commitAcknowledged, true); assert.ok(elapsedMs > 500);
        safe(response, 503, outcome === "error" ? "COMMIT_OUTCOME_UNKNOWN" : "AUTHENTICATION_UNAVAILABLE");
        assert.equal(Object.hasOwn(response.body, "user"), false);
        assert.equal(response.body.error.retryable, false);
        assert.equal(await count("operations"), receipts + 1);
        suite.diagnostic(JSON.stringify({ outcome, elapsedMs, stalledMs, commitAcknowledged, status: response.status, retryable: false }));
      } finally { store.state.afterSql = null; await app.close(); }
    });
  }

  await scenario("HTTP deadline after synchronous body processing denies before session dispatch", async input => {
    const app = await fixture.open({ budgets: { requestMs: 500, poolMs: 400, sqlMs: 400, authMs: 400 } });
    app.server.prependListener("request", req => req.once("end", () => {
      const started = performance.now();
      while (performance.now() - started < 550) {}
    }));
    const queries = store.state.sql.length;
    try {
      const response = await app.request({ method: "POST", token: input.request.token, body: "{}" });
      safe(response, 503, "AUTHENTICATION_UNAVAILABLE"); assert.equal(response.body.error.retryable, false);
      assert.equal(store.state.sql.length, queries); assert.equal(store.state.calls.length, 0);
      assert.equal(await count("identity_sessions"), 0);
    } finally { await app.close(); }
  });

  await scenario("HTTP deadline bounds a late dependency and holds admission until its work settles", async input => {
    let released = false; let settled = false; let observedSignal;
    const late = async request => {
      observedSignal = request.signal;
      await delay(250); settled = true;
      return { mustNotEscape: "SYNTHETIC_SECRET" };
    };
    const server = http.createServer(createRequestHandler(createSessionRoutes({ read: late, activate: late, logout: late }, { requestMs: 20 }), [],
      { admission: { acquire: () => ({ accepted: true, release() { released = true; } }) }, classifyRequest: () => "auth" }));
    const socketPath = `${store.database.directory}/http/app-${randomUUID()}.sock`;
    server.listen(socketPath); await once(server, "listening");
    try {
      const started = performance.now();
      const result = await new Promise((resolve, reject) => {
        const outgoing = http.request({ socketPath, path: "/auth/session", headers: { Authorization: `Bearer ${input.request.token}` }, agent: false }, response => {
          const chunks = []; response.on("data", chunk => chunks.push(chunk));
          response.on("end", () => { const text = Buffer.concat(chunks).toString(); resolve({ status: response.statusCode, headers: response.headers, text, body: JSON.parse(text) }); });
        });
        outgoing.on("error", reject); outgoing.end();
      });
      safe(result, 503, "AUTHENTICATION_UNAVAILABLE");
      assert.equal(result.body.error.retryable, false); assert.ok(performance.now() - started < 225);
      assert.equal(observedSignal.aborted, true); assert.equal(settled, false); assert.equal(released, false);
      await delay(275);
      assert.equal(settled, true); assert.equal(released, true);
    } finally { await new Promise(resolve => server.close(resolve)); }
  });
});
