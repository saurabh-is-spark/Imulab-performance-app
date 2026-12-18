import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

if (!process.env.CORE05_REVIEW_ROOT) throw new Error('Immutable candidate root required');
const root = resolve(process.env.CORE05_REVIEW_ROOT);
const { sessionFixture, authorized } = await import(pathToFileURL(resolve(root, 'imulab-backend/test/core/sessions/fixtures.mjs')));
const { authenticationResponse } = await import(pathToFileURL(resolve(root, 'imulab-backend/src/auth/sessions.mjs')));

async function durableState(f) {
  const result = {};
  for (const table of ['identity_sessions', 'identity_audit', 'identity_cleanup', 'operations', 'outbox', 'fences']) {
    result[table] = (await f.admin.query(`SELECT to_jsonb(t) AS row FROM imulab_private.${table} t ORDER BY to_jsonb(t)::text`)).rows;
  }
  return result;
}

const cases = [
  ['PUBLIC read on unrelated application data', `
    CREATE SCHEMA synthetic_outside;
    CREATE TABLE synthetic_outside.private_note(body text);
    INSERT INTO synthetic_outside.private_note VALUES ('SYNTHETIC_ONLY');
    GRANT USAGE ON SCHEMA synthetic_outside TO PUBLIC;
    GRANT SELECT ON synthetic_outside.private_note TO PUBLIC;`],
  ['PUBLIC security-definer data path', `
    CREATE SCHEMA synthetic_outside;
    GRANT USAGE ON SCHEMA synthetic_outside TO PUBLIC;
    CREATE FUNCTION synthetic_outside.read_private() RETURNS text LANGUAGE sql SECURITY DEFINER
      SET search_path=pg_catalog AS 'SELECT synthetic_private FROM auth.sessions LIMIT 1';
    GRANT EXECUTE ON FUNCTION synthetic_outside.read_private() TO PUBLIC;`],
  ['future PUBLIC relation grants', `
    CREATE SCHEMA synthetic_outside;
    GRANT USAGE ON SCHEMA synthetic_outside TO PUBLIC;
    ALTER DEFAULT PRIVILEGES IN SCHEMA synthetic_outside GRANT SELECT ON TABLES TO PUBLIC;`],
  ['indirect SET ROLE from runtime', `
    CREATE ROLE synthetic_hop NOLOGIN NOINHERIT;
    GRANT imulab_session_bridge TO synthetic_hop WITH INHERIT FALSE, SET TRUE;
    GRANT synthetic_hop TO core04_runtime WITH INHERIT FALSE, SET TRUE;`],
  ['PUBLIC CREATE on provider schema', `GRANT CREATE ON SCHEMA auth TO PUBLIC;`],
  ['unreviewed additional bridge caller', `
    CREATE ROLE synthetic_unreviewed LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
    GRANT USAGE ON SCHEMA imulab_private TO synthetic_unreviewed;
    GRANT EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) TO synthetic_unreviewed;`],
  ['loss of bypass privilege', `ALTER ROLE imulab_session_bridge NOBYPASSRLS;`],
];

for (const [label, sql] of cases) {
  test(`TL independent: ${label} fails safely without session mutation`, { timeout: 30000 }, async t => {
    const f = await sessionFixture();
    t.after(() => f.dispose());
    assert.deepEqual(await authorized(f), { id: 'preserved-user' });
    assert.equal((await f.admin.query("SELECT relrowsecurity FROM pg_class WHERE oid='auth.sessions'::regclass")).rows[0].relrowsecurity, true);
    const before = await durableState(f);
    await f.admin.query(sql);
    let entered = false;
    await assert.rejects(authorized(f, { work: async () => { entered = true; return { unsafe: true }; } }), error => {
      assert.equal(authenticationResponse(error).status, 503);
      return true;
    });
    assert.equal(entered, false);
    assert.deepEqual(await durableState(f), before);
  });
}
