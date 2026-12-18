import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blockedTransports } from './core05-local-network-guard.mjs';

const candidate = '5a07ba0e421a177ee67712bdf4a21b2dcdcb1789';
const archive = fs.realpathSync(process.argv[2]);
const output = path.resolve(process.argv[3]);
const root = fileURLToPath(new URL('../../', import.meta.url));
assert.ok(archive.startsWith('/private/tmp/imulab-qa-core05-5a07ba0.'));
assert.equal(fs.existsSync(path.join(archive, '.git')), false, 'Use an immutable archive, not a working checkout');
const hash = (value, algorithm = 'sha256') => createHash(algorithm).update(value).digest('hex');
const files = execFileSync('git', ['ls-tree', '-r', candidate, '--', 'imulab-backend/src', 'imulab-backend/test/core'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
function verifyArchive() {
  for (const entry of files) {
    const [metadata, file] = entry.split('\t');
    const bytes = fs.readFileSync(path.join(archive, file));
    assert.equal(hash(Buffer.concat([Buffer.from('blob ' + bytes.length + '\0'), bytes]), 'sha1'), metadata.split(' ')[2], 'Candidate archive changed: ' + file);
  }
}
verifyArchive();
const load = (file) => import(pathToFileURL(path.join(archive, file)).href);
const { sessionFixture, authorized, installProviderDouble } = await load('imulab-backend/test/core/sessions/fixtures.mjs');
const { startPostgres } = await load('imulab-backend/test/core/persistence/postgres.mjs');
const { migrate, grantRuntime } = await load('imulab-backend/src/persistence/migrate.mjs');
const { assertBridgeDefinition } = await load('imulab-backend/src/persistence/bridge.mjs');
const { authenticationResponse, createSessionAuthority } = await load('imulab-backend/src/auth/sessions.mjs');
const results = [];
const clusterDirectories = [];
const versions = new Set();
const sessionState = async (fixture) => hash(JSON.stringify((await fixture.admin.query(`SELECT
  (SELECT jsonb_agg(to_jsonb(entry) ORDER BY session_id) FROM imulab_private.identity_sessions entry) AS sessions,
  (SELECT jsonb_agg(to_jsonb(entry) ORDER BY environment,id) FROM imulab_private.fences entry) AS fences,
  (SELECT count(*) FROM imulab_private.identity_audit) AS audit,
  (SELECT count(*) FROM imulab_private.operations) AS operations,
  (SELECT count(*) FROM imulab_private.outbox) AS outbox`)).rows));
const unavailable = (error) => authenticationResponse(error).status === 503;
const deny = (error) => error.code === '42501';
async function outcome(work) {
  try { await work(); return { accepted: true }; }
  catch (error) { return { accepted: false, code: /^[A-Z0-9_]+$/.test(error.code ?? '') ? error.code : 'REDACTED_ERROR' }; }
}
async function preflight(fixture) {
  const client = await fixture.admin.connect();
  try {
    await client.query('BEGIN READ ONLY');
    await assertBridgeDefinition(client);
    await client.query("SELECT imulab_private.assert_session_bridge('core04_runtime'::name)");
  } finally { await client.query('ROLLBACK'); client.release(); }
}
async function probe(id, matrixIds, work, basic = false) {
  const entry = { id, matrixIds, status: 'RUNNING', observations: {} };
  const started = Date.now();
  let fixture;
  try {
    if (basic) {
      const database = await startPostgres();
      fixture = { database, admin: database.pool('core04_migrator'), dispose: () => database.dispose() };
    } else fixture = await sessionFixture();
    clusterDirectories.push(fixture.database.directory);
    versions.add(fixture.database.version);
    const isolation = (await fixture.admin.query("SELECT current_setting('listen_addresses') AS tcp, current_setting('unix_socket_permissions') AS permissions")).rows[0];
    assert.equal(isolation.tcp, '');
    assert.equal(isolation.permissions, '0700');
    if (!basic) {
      assert.deepEqual(await authorized(fixture), { id: 'preserved-user' });
      await preflight(fixture);
      entry.observations.healthyControl = true;
    }
    entry.status = await work(fixture, entry.observations) ?? 'PASS';
  } catch (error) {
    entry.status = 'NEEDS_FIX';
    entry.failure = { code: error.code ?? 'REDACTED_ERROR', message: error instanceof assert.AssertionError ? error.message.split('\n')[0] : 'Probe error; raw detail omitted' };
  } finally {
    if (fixture) {
      try { await fixture.dispose(); entry.cleanup = !fs.existsSync(fixture.database.directory); }
      catch { entry.cleanup = false; entry.status = 'HARNESS_ERROR'; }
    }
  }
  entry.durationMs = Date.now() - started;
  results.push(entry);
  console.log(JSON.stringify(entry));
}

await probe('QA-BRIDGE-MAINTAIN', ['BR-03', 'BR-04', 'BR-15'], async (fixture, observations) => {
  observations.variants = [];
  for (const role of ['imulab_session_bridge', 'core04_runtime']) {
    const before = await sessionState(fixture);
    await fixture.admin.query('GRANT MAINTAIN ON auth.sessions TO ' + role);
    const variant = { role, effectiveMaintain: (await fixture.admin.query("SELECT has_table_privilege($1,'auth.sessions','MAINTAIN') AS allowed", [role])).rows[0].allowed };
    variant.preflight = await outcome(() => preflight(fixture));
    variant.migrate = await outcome(() => migrate(fixture.admin));
    variant.grantRuntime = await outcome(() => grantRuntime(fixture.admin, 'core04_runtime'));
    variant.application = await outcome(() => authorized(fixture));
    variant.stateUnchanged = before === await sessionState(fixture);
    const client = await (role === 'core04_runtime' ? fixture.database.pool(role, 1) : fixture.admin).connect();
    try {
      await client.query('BEGIN');
      if (role === 'imulab_session_bridge') await client.query('SET LOCAL ROLE ' + role);
      variant.maintenanceIdentity = (await client.query('SELECT session_user::text,current_user::text')).rows[0];
      variant.maintenanceScope = role === 'core04_runtime' ? 'Actual runtime LOGIN; no additional schema grants' : 'Trusted admin SET LOCAL ROLE: effective authority only, not an assumption-path proof';
      variant.maintenanceCommand = await outcome(() => client.query('LOCK TABLE auth.sessions IN ACCESS EXCLUSIVE MODE'));
    } finally { await client.query('ROLLBACK'); client.release(); }
    observations.variants.push(variant);
    await fixture.admin.query('REVOKE MAINTAIN ON auth.sessions FROM ' + role);
    await authorized(fixture);
  }
  assert.ok(observations.variants.every((variant) => !variant.preflight.accepted && !variant.migrate.accepted && !variant.grantRuntime.accepted && !variant.application.accepted), 'Excess MAINTAIN privilege was accepted by a bridge validation boundary');
});

await probe('QA-BRIDGE-GUARD-METADATA', ['BR-09', 'BR-11', 'BR-15'], async (fixture, observations) => {
  const definition = (await fixture.admin.query("SELECT pg_get_functiondef('imulab_private.assert_session_bridge(name)'::regprocedure) AS definition")).rows[0].definition;
  observations.variants = [];
  for (const statement of [
    'ALTER FUNCTION imulab_private.assert_session_bridge(name) RESET ALL',
    'ALTER FUNCTION imulab_private.assert_session_bridge(name) SET search_path = public, pg_catalog',
    'ALTER FUNCTION imulab_private.assert_session_bridge(name) SET row_security = on',
  ]) {
    const before = await sessionState(fixture);
    await fixture.admin.query(statement);
    const variant = { statement, preflight: await outcome(() => preflight(fixture)), migrate: await outcome(() => migrate(fixture.admin)), grantRuntime: await outcome(() => grantRuntime(fixture.admin, 'core04_runtime')), application: await outcome(() => authorized(fixture)) };
    variant.stateUnchanged = before === await sessionState(fixture);
    observations.variants.push(variant);
    await fixture.admin.query(definition);
    await authorized(fixture);
  }
  assert.ok(observations.variants.every((variant) => !variant.preflight.accepted && !variant.migrate.accepted && !variant.grantRuntime.accepted && !variant.application.accepted), 'Invoker guard configuration drift was accepted by a bridge validation boundary');
});

await probe('QA-BRIDGE-BOUND-CALLER', ['BR-07', 'BR-09', 'BR-10'], async (fixture, observations) => {
  await fixture.admin.query(`CREATE ROLE qa_bridge_intruder LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION;
    GRANT USAGE ON SCHEMA imulab_private TO qa_bridge_intruder;
    GRANT EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) TO qa_bridge_intruder`);
  const intruder = fixture.database.pool('qa_bridge_intruder', 1);
  observations.login = (await intruder.query("SELECT session_user::text, current_user::text, (SELECT rolsuper FROM pg_roles WHERE rolname=current_user) AS superuser")).rows[0];
  assert.deepEqual(observations.login, { session_user: 'qa_bridge_intruder', current_user: 'qa_bridge_intruder', superuser: false });
  await intruder.query(`SELECT set_config('imulab.environment','synthetic',false), set_config('imulab.principal_id','preserved-user',false),
    set_config('imulab.bridge_runtime_oid',current_user::regrole::oid::text,false), set_config('imulab.bridge_runtime_role',current_user,false)`);
  const before = await sessionState(fixture);
  for (const statement of ['SET ROLE core04_runtime', 'SET ROLE imulab_session_bridge', 'GRANT imulab_session_bridge TO qa_bridge_intruder', 'ALTER FUNCTION imulab_private.provider_session(uuid,uuid) RESET ALL']) await assert.rejects(intruder.query(statement), deny);
  await assert.rejects(intruder.query('SELECT * FROM imulab_private.provider_session($1,$2)', [fixture.state.session, fixture.state.subject]), deny);
  await assert.rejects(authorized(fixture), unavailable);
  await assert.rejects(preflight(fixture));
  await fixture.admin.query('REVOKE EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) FROM core04_runtime');
  await assert.rejects(intruder.query('SELECT * FROM imulab_private.provider_session($1,$2)', [fixture.state.session, fixture.state.subject]), deny);
  assert.equal(before, await sessionState(fixture));
  await fixture.admin.query(`REVOKE EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) FROM qa_bridge_intruder;
    GRANT EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) TO core04_runtime;
    GRANT EXECUTE ON FUNCTION imulab_private.assert_session_bridge(name) TO qa_bridge_intruder`);
  await assert.rejects(preflight(fixture));
  await fixture.admin.query('REVOKE EXECUTE ON FUNCTION imulab_private.assert_session_bridge(name) FROM qa_bridge_intruder');
  await authorized(fixture);
  observations.spoofedCallerDenied = true;
  observations.originalRuntimeGrantLossDoesNotRebind = true;
  observations.guardExtraGranteeRejected = true;
  observations.rollbackAndRecovery = true;
});

await probe('QA-BRIDGE-RLS-AND-LOGIN-BOUNDARIES', ['BR-01', 'BR-02', 'BR-06', 'BR-09', 'BR-10'], async (fixture, observations) => {
  await fixture.admin.query('ALTER TABLE auth.sessions FORCE ROW LEVEL SECURITY; ALTER ROLE anon LOGIN; ALTER ROLE authenticated LOGIN');
  await authorized(fixture);
  observations.logins = [];
  for (const role of ['core04_runtime', 'anon', 'authenticated']) {
    const client = fixture.database.pool(role, 1);
    const login = (await client.query('SELECT session_user::text,current_user::text')).rows[0];
    assert.deepEqual(login, { session_user: role, current_user: role });
    observations.logins.push(login);
    for (const statement of ['SET ROLE imulab_session_bridge', 'SET ROLE core04_migrator', 'SELECT id FROM auth.sessions', 'ALTER FUNCTION imulab_private.provider_session(uuid,uuid) SECURITY INVOKER', 'DROP FUNCTION imulab_private.provider_session(uuid,uuid)']) await assert.rejects(client.query(statement), deny);
  }
  const runtime = await fixture.runtime.connect();
  try {
    await runtime.query("BEGIN; SELECT set_config('imulab.environment','synthetic',true),set_config('imulab.principal_id','preserved-user',true)");
    const valid = await runtime.query('SELECT * FROM imulab_private.provider_session($1,$2)', [fixture.state.session, fixture.state.subject]);
    assert.equal(valid.rowCount, 1);
    assert.deepEqual(valid.fields.map((field) => field.name), ['id', 'user_id', 'created_at']);
    for (const parameters of [[fixture.state.session, randomUUID()], [randomUUID(), fixture.state.subject], [null, fixture.state.subject]]) assert.equal((await runtime.query('SELECT * FROM imulab_private.provider_session($1,$2)', parameters)).rowCount, 0);
    observations.exactProjectionAndNegativePairs = true;
  } finally { await runtime.query('ROLLBACK'); runtime.release(); }
});

await probe('QA-BRIDGE-WARM-PRIVILEGE-LOSS', ['BR-13', 'BR-14'], async (fixture, observations) => {
  const pool = fixture.database.pool('core04_runtime', 1);
  const wrapped = { async connect() {
    const client = await pool.connect();
    return { release: (broken) => client.release(broken), query(text, values) {
      return text === 'SELECT * FROM imulab_private.provider_session($1, $2)'
        ? client.query({ name: 'qa-independent-warm-bridge', text, values }) : client.query(text, values);
    } };
  } };
  const authority = createSessionAuthority({ pool: wrapped, verifier: fixture.verifier, clock: () => fixture.state.now });
  observations.losses = [];
  for (const [label, remove, restore] of [
    ['SELECT', 'REVOKE SELECT(id) ON auth.sessions FROM imulab_session_bridge', 'GRANT SELECT(id) ON auth.sessions TO imulab_session_bridge'],
    ['auth-USAGE', 'REVOKE USAGE ON SCHEMA auth FROM imulab_session_bridge', 'GRANT USAGE ON SCHEMA auth TO imulab_session_bridge'],
    ['private-USAGE', 'REVOKE USAGE ON SCHEMA imulab_private FROM imulab_session_bridge', 'GRANT USAGE ON SCHEMA imulab_private TO imulab_session_bridge'],
    ['EXECUTE', 'REVOKE EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) FROM core04_runtime', 'GRANT EXECUTE ON FUNCTION imulab_private.provider_session(uuid,uuid) TO core04_runtime'],
    ['BYPASSRLS', 'ALTER ROLE imulab_session_bridge NOBYPASSRLS', 'ALTER ROLE imulab_session_bridge BYPASSRLS'],
  ]) {
    await authorized(fixture, { authority });
    const before = await sessionState(fixture);
    await fixture.admin.query(remove);
    await assert.rejects(authorized(fixture, { authority }), unavailable);
    const freshPool = fixture.database.pool('core04_runtime', 1);
    const fresh = createSessionAuthority({ pool: freshPool, verifier: fixture.verifier, clock: () => fixture.state.now });
    await assert.rejects(authorized(fixture, { authority: fresh }), unavailable);
    assert.equal(before, await sessionState(fixture));
    await fixture.admin.query(restore);
    await authorized(fixture, { authority });
    await freshPool.end();
    observations.losses.push({ label, warm503: true, fresh503: true, stateUnchanged: true, recovered: true });
  }
});

await probe('QA-BRIDGE-EFFECTIVE-AND-FUTURE-GRANTS', ['BR-03', 'BR-05', 'BR-08', 'BR-12', 'BR-15'], async (fixture, observations) => {
  observations.variants = [];
  for (const [label, add, remove] of [
    ['PUBLIC-extra-column', 'GRANT SELECT(synthetic_private) ON auth.sessions TO PUBLIC', 'REVOKE SELECT(synthetic_private) ON auth.sessions FROM PUBLIC'],
    ['future-PUBLIC-table', 'ALTER DEFAULT PRIVILEGES IN SCHEMA auth GRANT SELECT ON TABLES TO PUBLIC; CREATE TABLE auth.qa_future(id integer)', 'DROP TABLE auth.qa_future; ALTER DEFAULT PRIVILEGES IN SCHEMA auth REVOKE SELECT ON TABLES FROM PUBLIC'],
    ['null-ACL-definer', "CREATE FUNCTION auth.qa_public_definer() RETURNS integer LANGUAGE sql SECURITY DEFINER AS 'SELECT 1'", 'DROP FUNCTION auth.qa_public_definer()'],
    ['ADMIN-only', 'CREATE ROLE qa_admin_edge NOLOGIN; GRANT imulab_session_bridge TO qa_admin_edge WITH ADMIN TRUE, SET FALSE, INHERIT FALSE', 'REVOKE imulab_session_bridge FROM qa_admin_edge CASCADE; DROP ROLE qa_admin_edge'],
  ]) {
    await authorized(fixture);
    const before = await sessionState(fixture);
    await fixture.admin.query(add);
    await assert.rejects(preflight(fixture));
    await assert.rejects(migrate(fixture.admin));
    await assert.rejects(grantRuntime(fixture.admin, 'core04_runtime'));
    await assert.rejects(authorized(fixture), unavailable);
    assert.equal(before, await sessionState(fixture));
    await fixture.admin.query(remove);
    await authorized(fixture);
    observations.variants.push({ label, allBoundariesReject: true, rollbackAndRecovery: true });
  }
});

await probe('QA-BRIDGE-TEMP-RESOLUTION', ['BR-11'], async (fixture, observations) => {
  await fixture.admin.query('GRANT TEMPORARY ON DATABASE postgres TO core04_runtime');
  const before = await sessionState(fixture);
  const client = await fixture.runtime.connect();
  try {
    await client.query("CREATE TEMP TABLE sessions(id uuid,user_id uuid,created_at timestamptz); INSERT INTO sessions VALUES (NULL,NULL,NULL)");
    observations.bridgeVisibleTempSchemas = (await client.query("SELECT nspname FROM pg_catalog.pg_namespace WHERE nspname LIKE 'pg_temp_%' AND has_schema_privilege('imulab_session_bridge',oid,'USAGE') ORDER BY nspname")).rows.map((row) => row.nspname);
    await client.query("SET search_path=pg_temp,public,auth,pg_catalog; BEGIN; SELECT set_config('imulab.environment','synthetic',true),set_config('imulab.principal_id','preserved-user',true)");
    try {
      const result = await client.query('SELECT * FROM imulab_private.provider_session($1,$2)', [fixture.state.session, fixture.state.subject]);
      assert.equal(result.rowCount, 1);
      assert.equal(result.rows[0].id, fixture.state.session);
      observations.qualifiedProviderIgnoresTempSessions = true;
    } catch (error) {
      assert.equal(error.code, '42501');
      assert.equal(error.message, 'unsafe bridge function or schema privileges');
      observations.rejectedBySchemaInventory = true;
      await client.query('ROLLBACK');
      const authority = createSessionAuthority({ pool: { async connect() {
        return { query: (text, values) => client.query(text, values), release() {} };
      } }, verifier: fixture.verifier, clock: () => fixture.state.now });
      await assert.rejects(authorized(fixture, { authority }), unavailable);
      observations.sameConnection503 = true;
      observations.stateUnchanged = before === await sessionState(fixture);
      assert.equal(observations.stateUnchanged, true);
      observations.limit = 'Safe inventory denial, not successful authorization with hostile temporary objects; caller TEMPORARY was granted solely for this synthetic probe. A different pooled connection need not reject.';
    }
  } finally { await client.query('ROLLBACK; RESET search_path; DROP TABLE IF EXISTS pg_temp.sessions'); client.release(); }
  await fixture.restart();
  await authorized(fixture);
  observations.restartAndRecovery = true;
});

await probe('QA-BRIDGE-INSTALLATION-OBSERVER', ['BR-16', 'BR-18', 'BR-21'], async (fixture, observations) => {
  await installProviderDouble(fixture.admin);
  await fixture.admin.query('CREATE ROLE qa_install_observer LOGIN NOSUPERUSER NOBYPASSRLS; GRANT USAGE ON SCHEMA imulab_private TO qa_install_observer');
  const observer = fixture.database.pool('qa_install_observer', 1);
  observations.observer = (await observer.query('SELECT session_user::text,current_user::text')).rows[0];
  assert.equal(observations.observer.session_user, 'qa_install_observer');
  const client = await fixture.admin.connect();
  let supplied = false;
  observations.boundaries = [];
  const wrapped = { async connect() {
    assert.equal(supplied, false); supplied = true;
    return { release: (broken) => client.release(broken), async query(text, values) {
      const result = await client.query(text, values);
      if (typeof text === 'string' && text.includes('CREATE FUNCTION imulab_private.assert_session_bridge(')) {
        const exists = (await observer.query("SELECT to_regprocedure('imulab_private.provider_session(uuid,uuid)') IS NOT NULL AS visible")).rows[0].visible;
        assert.equal(exists, false);
        await assert.rejects(observer.query('SELECT * FROM imulab_private.provider_session(NULL::uuid,NULL::uuid)'));
        observations.boundaries.push({ point: 'after-original-0004-before-commit', visible: false, callable: false });
      }
      return result;
    } };
  } };
  await migrate(wrapped, undefined, { bridgeRuntimeRole: 'core04_runtime' });
  assert.equal(observations.boundaries.length, 1);
  await assert.rejects(observer.query('SELECT * FROM imulab_private.provider_session(NULL::uuid,NULL::uuid)'), deny);
  observations.committedObserverDenied = true;
  observations.limit = 'Observed original 0004 after its SQL batch and before commit, plus after commit; did not instrument inside the immutable SQL batch.';
}, true);

verifyArchive();
assert.equal(blockedTransports.length, 0, 'A test attempted a non-fixture transport');
const report = {
  generatedAt: new Date().toISOString(), candidate, archive, postgresVersions: [...versions],
  qaSourceHead: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  qaDirty: Boolean(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim()),
  qaSourceFiles: Object.fromEntries(['tests/security/core05-bridge-independent.mjs', 'tests/security/core05-local-network-guard.mjs'].map((file) => [file, hash(fs.readFileSync(path.join(root, file)))])),
  tooling: {
    node: process.version,
    packages: Object.fromEntries([['pg', process.env.CORE04_TOOL_ROOT], ['@embedded-postgres/darwin-arm64', process.env.CORE04_TOOL_ROOT], ['jose', process.env.CORE05_TOOL_ROOT], ['@supabase/auth-js', process.env.CORE05_TOOL_ROOT], ['tslib', process.env.CORE05_TOOL_ROOT]].map(([name, directory]) => [name, JSON.parse(fs.readFileSync(path.join(directory, 'node_modules', name, 'package.json'), 'utf8')).version])),
    lockSha256: Object.fromEntries([process.env.CORE04_TOOL_ROOT, process.env.CORE05_TOOL_ROOT].map((directory) => [directory, hash(fs.readFileSync(path.join(directory, 'package-lock.json')))])),
  },
  status: results.every((entry) => entry.status === 'PASS') ? 'LOCAL_PASS_ONLY' : 'NEEDS_FIX',
  results, counts: { probes: results.length, pass: results.filter((entry) => entry.status === 'PASS').length, needsFix: results.filter((entry) => entry.status === 'NEEDS_FIX').length },
  sourceIntegrity: { verifiedFiles: files.length, unchangedBeforeAndAfter: true, migrationSha256: Object.fromEntries(files.map((entry) => entry.split('\t')[1]).filter((file) => /\/migrations\/.*\.sql$/.test(file)).map((file) => [path.basename(file), hash(fs.readFileSync(path.join(archive, file)))])) },
  cleanup: { clusters: clusterDirectories.length, allRemoved: clusterDirectories.every((directory) => !fs.existsSync(directory)) },
  network: { tcpListeners: false, managedConnections: 0, nonFixtureTransportAttempts: blockedTransports.length },
  canonicalQa: { rerun: false, changed: false, A: 45, C: 10, blocked: 300, security: 'NOT_PASSED' },
  limits: ['Actual disposable PostgreSQL with local provider doubles only', 'Independent probes supplement, not replace, candidate suite results', 'No managed operator or provider compatibility claim', 'No CORE-05 acceptance, downstream release or QA adapter binding'],
};
fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ status: report.status, counts: report.counts, cleanup: report.cleanup, output }));
process.exitCode = report.status === 'LOCAL_PASS_ONLY' ? 0 : 1;
