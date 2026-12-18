import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { startPostgres } from "../../persistence/postgres.mjs";
import { fingerprint } from "../../../../src/persistence/repository.mjs";
import { syntheticFixture } from "../fixture.mjs";
import { verifyProbeJwt } from "../probe.mjs";
import { createCandidate } from "./candidate.mjs";

export async function createFixture() {
  const database = await startPostgres();
  try {
    let admin = database.pool("core04_migrator");
    let runtime = database.pool();
    let auth = database.pool("boundary_auth");
    await admin.query(await readFile(new URL("fixture.sql", import.meta.url), "utf8"));
    await admin.query(await readFile(new URL("hook-proposal.sql", import.meta.url), "utf8"));
    const signing = syntheticFixture();
    const subject = signing.expectedSub;
    const sessionId = signing.sampleClaims.session_id;
    const issuer = signing.issuer;
    const active = new Set();
    const tokens = new Map();
    const calls = [];
    const state = { now: 0, started: 0, intercept: null };
    const provider = {
      async check(token, details) {
        calls.push({ token, ...details });
        if (state.intercept) return state.intercept(token, details);
        const claims = tokens.get(token);
        return claims && active.has(claims.session_id)
          ? { status: "valid", subject: claims.sub, sessionId: claims.session_id }
          : { status: "invalid" };
      },
    };
    const sign = (claims) => {
      const token = signing.signToken(claims);
      tokens.set(token, claims);
      return token;
    };
    const claims = (patch = {}) => ({ ...signing.sampleClaims, aal: "aal2", iat: Math.floor(state.now / 1000),
      exp: Math.floor(state.now / 1000) + 900, ...patch });
    const hook = async (event, client = auth) => (await client.query(
      "SELECT boundary_candidate.custom_access_token_hook($1::jsonb) AS event", [JSON.stringify(event)])).rows[0].event;
    const issue = async (patch = {}) => {
      const standard = claims(patch);
      return sign((await hook({ user_id: standard.sub, claims: standard })).claims);
    };
    const activate = async (token) => {
      const claim = tokens.get(token);
      await admin.query(`INSERT INTO boundary_candidate.sessions VALUES ($1,$2,$3,$4,$5,$5,'active')
        ON CONFLICT (environment,issuer,session_id) DO NOTHING`,
      ["synthetic", issuer, claim.session_id, claim.sub, claim.imulab_session_started_ms]);
    };
    const fixture = {
      database, state, calls, active, tokens, subject, sessionId, issuer, provider, claims, issue, sign, hook, activate,
      get admin() { return admin; },
      get runtime() { return runtime; },
      get auth() { return auth; },
      verify: (token, now) => verifyProbeJwt(token, signing.publicJwks, subject, issuer, now),
      async reset() {
        state.started = Math.floor(Date.now() / 1000) * 1000 - 2000;
        state.now = state.started;
        state.intercept = null;
        active.clear(); tokens.clear(); calls.length = 0;
        active.add(sessionId);
        await admin.query(`TRUNCATE boundary_candidate.principals, boundary_candidate.sessions, auth.sessions;
          TRUNCATE imulab_private.outbox, imulab_private.audit, imulab_private.operations, imulab_private.users, imulab_private.record_history CASCADE;
          UPDATE imulab_private.fences SET revision=1, enabled=true;
          INSERT INTO imulab_private.fences(environment,id) VALUES ('synthetic','worker-a') ON CONFLICT DO NOTHING`);
        await admin.query("INSERT INTO auth.sessions VALUES ($1,$2,$3)", [sessionId, subject, new Date(state.started)]);
        await admin.query("INSERT INTO boundary_candidate.principals VALUES ('synthetic',$1,$2,'principal-a',true,true,true)", [issuer, subject]);
        await admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','record-a',$1)",
          [JSON.stringify({ id: "record-a", value: "synthetic-protected" })]);
        const token = await issue();
        await activate(token);
        return fixture.input(token);
      },
      input(token) {
        return { token, environment: "synthetic", actorKind: "human", principalId: "principal-a", operation: "boundary-proof",
          key: randomUUID(), operationId: randomUUID(), fingerprint: fingerprint({ synthetic: true }),
          fenceIds: ["principal-a", "worker-a"], records: [{ collection: "users", id: "record-a" }] };
      },
      candidate(options = {}) {
        return createCandidate({ pool: runtime, provider, verify: fixture.verify, now: () => state.now, ...options });
      },
      async logout() {
        await admin.query("DELETE FROM auth.sessions WHERE id=$1", [sessionId]);
        active.delete(sessionId);
      },
      async revoke(status = "revoked") {
        const client = await admin.connect();
        try {
          for (let attempt = 1; attempt <= 3; attempt += 1) {
            try {
              await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
              await client.query("SET LOCAL lock_timeout='2s'");
              await client.query("UPDATE imulab_private.fences SET revision=revision+1 WHERE environment='synthetic' AND id='principal-a'");
              await client.query("UPDATE boundary_candidate.sessions SET state=$1 WHERE session_id=$2", [status, sessionId]);
              await client.query("COMMIT");
              return;
            } catch (error) {
              await client.query("ROLLBACK");
              if (error.code !== "40001" || attempt === 3) throw error;
            }
          }
        }
        finally { client.release(); }
      },
      async restart() {
        await database.restart();
        admin = database.pool("core04_migrator"); runtime = database.pool(); auth = database.pool("boundary_auth");
      },
      async effectCount() {
        return (await admin.query("SELECT count(*)::int AS count FROM imulab_private.operations")).rows[0].count;
      },
    };
    return fixture;
  } catch (error) { await database.dispose(); throw error; }
}
