import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { sessionFixture, authorized } = await import(pathToFileURL(resolve(process.argv[2], 'imulab-backend/test/core/sessions/fixtures.mjs')).href);

const fixture = await sessionFixture();
try {
  await authorized(fixture);
  console.log('PASS: valid synthetic session authorized before RLS');
  await fixture.admin.query('ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY');
  const schema = (await fixture.admin.query(`SELECT relrowsecurity,
    (SELECT count(*)::int FROM pg_policy WHERE polrelid = 'auth.sessions'::regclass) AS policies
    FROM pg_class WHERE oid = 'auth.sessions'::regclass`)).rows[0];
  assert.equal(schema.relrowsecurity, true);
  assert.equal(schema.policies, 0);
  console.log('CONTROL: provider session exists; RLS enabled with zero policies');
  const rows = (await fixture.admin.query('SELECT count(*)::int AS count FROM auth.sessions')).rows[0].count;
  assert.equal(rows, 1);
  let denied = false;
  try { await authorized(fixture); }
  catch (error) {
    denied = true;
    console.log(JSON.stringify({ validSessionDenied: true, errorCode: error.code, errorName: error.name }));
  }
  assert.equal(denied, true, 'Reproduction requires a denial of the still-valid session');
  const session = (await fixture.admin.query(`SELECT revoked_at IS NOT NULL AS revoked, revocation_reason
    FROM imulab_private.identity_sessions`)).rows[0];
  console.log(JSON.stringify({ applicationSession: session }));
  assert.equal(session.revoked, true);
  assert.equal(session.revocation_reason, 'provider_revoked');
  console.log('REPRODUCED: RLS-hidden provider row denies valid session and persists provider_revoked tombstone');
} finally { await fixture.dispose(); }
