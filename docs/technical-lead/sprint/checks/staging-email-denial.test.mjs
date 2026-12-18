// Local synthetic PostgreSQL proof only. No network listener or managed URL.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

test('staging mail denial: real SQL, least privilege, collision and inherited defaults', async () => {
  assert.ok(process.env.E1_POSTGRES_BIN && process.env.E1_PG_TOOL_ROOT);
  const binaries = realpathSync(process.env.E1_POSTGRES_BIN);
  const require = createRequire(path.join(realpathSync(process.env.E1_PG_TOOL_ROOT), 'package.json'));
  const { Client } = require('pg');
  const directory = realpathSync(mkdtempSync(path.join(tmpdir(), 'imulab-e1-mail-')));
  const data = path.join(directory, 'data');
  const socket = path.join(directory, 'sock');
  mkdirSync(socket, { mode: 0o700 });
  const command = (name, args) => execFileSync(path.join(binaries, name), args, {
    encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const clients = [];
  const connect = async (user, database = 'postgres') => {
    const client = new Client({ host: socket, port: 5432, user, database, connectionTimeoutMillis: 3000 });
    clients.push(client); await client.connect(); return client;
  };
  let started = false;
  try {
    command('initdb', ['-D', data, '-U', 'local_test_admin', '--auth=trust', '--no-locale', '--encoding=UTF8']);
    command('pg_ctl', ['-D', data, '-l', path.join(directory, 'postgres.log'), '-w', '-o',
      `-c listen_addresses='' -c unix_socket_permissions=0700 -k ${socket} -p 5432`, 'start']);
    started = true;
    const admin = await connect('local_test_admin');
    await admin.query(`CREATE ROLE staging_operator LOGIN NOSUPERUSER NOCREATEROLE NOBYPASSRLS;
      CREATE ROLE supabase_auth_admin LOGIN NOSUPERUSER NOCREATEROLE NOBYPASSRLS;
      CREATE ROLE anon LOGIN; CREATE ROLE authenticated LOGIN; CREATE ROLE unrelated LOGIN;
      GRANT CREATE ON DATABASE postgres TO staging_operator;`);
    const operator = await connect('staging_operator');
    const sql = readFileSync(new URL('./staging-email-denial.sql', import.meta.url), 'utf8');
    await operator.query(sql);
    const auth = await connect('supabase_auth_admin');
    for (const input of [null, {}, { email_data: { token: 'SYNTHETIC_SENTINEL', email_action_type: 'recovery' } }]) {
      const { rows } = await auth.query('SELECT imulab_staging_controls.deny_auth_email($1::jsonb) AS result', [input]);
      assert.deepEqual(rows[0].result, { error: { http_code: 403, message: 'Email delivery is disabled in synthetic staging.' } });
    }
    const { rows: [definition] } = await admin.query(`SELECT p.prosecdef, p.provolatile, p.proconfig
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='imulab_staging_controls' AND p.proname='deny_auth_email'`);
    assert.equal(definition.prosecdef, false);
    assert.equal(definition.provolatile, 'i');
    assert.deepEqual(definition.proconfig, ['search_path=""']);
    for (const user of ['anon', 'authenticated', 'unrelated']) {
      const client = await connect(user);
      await assert.rejects(client.query(`SELECT imulab_staging_controls.deny_auth_email('{}')`), { code: '42501' });
    }
    await assert.rejects(auth.query('CREATE TABLE imulab_staging_controls.forbidden(id int)'), { code: '42501' });
    await assert.rejects(operator.query(sql), { code: '42P06' });
    await operator.query('ROLLBACK');
    assert.equal((await auth.query(`SELECT imulab_staging_controls.deny_auth_email('{}') AS r`)).rows[0].r.error.http_code, 403);

    // Unexpected default EXECUTE must abort, not broaden access silently.
    await admin.query('CREATE DATABASE unexpected_defaults OWNER staging_operator');
    const defaultOperator = await connect('staging_operator', 'unexpected_defaults');
    await defaultOperator.query('ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO unrelated');
    await assert.rejects(defaultOperator.query(sql), { code: 'P0001' });
    await defaultOperator.query('ROLLBACK');
    assert.equal((await defaultOperator.query(`SELECT count(*)::int AS n FROM pg_namespace WHERE nspname='imulab_staging_controls'`)).rows[0].n, 0);
    // QA adversarial cases: an allowed grantee can still have excess powers.
    for (const [database, privilege] of [
      ['excess_schema', 'GRANT USAGE, CREATE ON SCHEMAS TO supabase_auth_admin'],
      ['excess_delegation', 'GRANT EXECUTE ON FUNCTIONS TO supabase_auth_admin WITH GRANT OPTION'],
    ]) {
      await admin.query(`CREATE DATABASE ${database} OWNER staging_operator`);
      const extra = await connect('staging_operator', database);
      await extra.query(`ALTER DEFAULT PRIVILEGES ${privilege}`);
      await assert.rejects(extra.query(sql), { code: 'P0001' });
      await extra.query('ROLLBACK');
      assert.equal((await extra.query(`SELECT count(*)::int AS n FROM pg_namespace WHERE nspname='imulab_staging_controls'`)).rows[0].n, 0);
    }
    console.log('LOCAL ONLY: constant refusal, invoker rights, client denial, no schema CREATE, duplicate refusal, unexpected-default rollback, allowed-role CREATE/grant-option rollback');
    console.log(command('postgres', ['--version']).trim());
  } finally {
    for (const client of clients) await client.end().catch(() => {});
    if (started) command('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']);
    rmSync(directory, { recursive: true, force: true });
  }
});
