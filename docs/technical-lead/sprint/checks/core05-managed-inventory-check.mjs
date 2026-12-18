// Local safety check for the read-only inventory, never a managed compatibility test.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import '../evidence/core05-bridge-recheck/core05-local-network-guard.mjs';

const archive = resolve(process.argv[2]);
assert.ok(archive.startsWith('/private/tmp/imulab-'));
const { startPostgres } = await import(pathToFileURL(`${archive}/imulab-backend/test/core/persistence/postgres.mjs`));
const { installProviderDouble } = await import(pathToFileURL(`${archive}/imulab-backend/test/core/sessions/fixtures.mjs`));
const sql = readFileSync(new URL('./core05-managed-inventory.sql', import.meta.url), 'utf8');
const database = await startPostgres();
const result = { sqlSha256: createHash('sha256').update(sql).digest('hex'), managed: false, checks: [] };
try {
  const admin = database.pool('core04_migrator');
  const inventory = async (pool) => {
    const client = await pool.connect();
    try {
      const replies = await client.query(sql);
      const record = replies.find((reply) => reply.fields.some((field) => field.name === 'core05_preinstall_inventory')).rows[0].core05_preinstall_inventory;
      assert.equal(record.transactionReadOnly, 'on');
      assert.equal(replies.at(-1).command, 'ROLLBACK');
      return record;
    } finally { await client.query('ROLLBACK'); client.release(); }
  };
  const before = await inventory(admin);
  assert.equal(before.authSessions, null);
  assert.equal(before.bridgeRole, null);
  result.checks.push('Missing provider objects reported safely; transaction is read-only and rolled back');
  await installProviderDouble(admin);
  await admin.query(`INSERT INTO auth.sessions VALUES ('00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002', now(), 'SYNTHETIC_ROW_MUST_NOT_APPEAR');
    CREATE ROLE core05_inventory_operator LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
    GRANT USAGE ON SCHEMA auth TO core05_inventory_operator`);
  const rowBefore = (await admin.query('TABLE auth.sessions')).rows;
  const after = await inventory(database.pool('core05_inventory_operator'));
  assert.equal(after.operator.superuser, false);
  assert.equal(after.canInspectPasswordAbsence, false);
  assert.equal(after.bridgeRole.login, false);
  assert.equal(after.authSessions.rowSecurity, true);
  assert.equal(after.authSessions.requiredColumns.length, 3);
  const text = JSON.stringify(after);
  assert.equal(text.includes('SYNTHETIC_ROW_MUST_NOT_APPEAR'), false);
  assert.equal(text.includes('00000000-0000-0000-0000-000000000001'), false);
  assert.deepEqual((await admin.query('TABLE auth.sessions')).rows, rowBefore);
  result.checks.push('Actual non-superuser catalog inspection works without reading password values or synthetic Auth rows');
  result.checks.push('Only three required column descriptions returned; provider rows unchanged');
  result.status = 'LOCAL_PASS_ONLY';
} finally { await database.dispose(); result.clusterRemoved = !existsSync(database.directory); }
assert.equal(result.clusterRemoved, true);
writeFileSync(process.argv[3], JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
