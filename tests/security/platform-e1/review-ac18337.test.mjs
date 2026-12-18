import assert from 'node:assert/strict';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.CORE05_OWNER_DIAGNOSTICS_ROOT;
assert.ok(root, 'CORE05_OWNER_DIAGNOSTICS_ROOT must identify the reviewed candidate');
const backend = join(root, 'imulab-backend');
const moduleUrl = path => pathToFileURL(join(backend, path));
assert.equal(createHash('sha256').update(readFileSync(join(backend, 'test/core/sessions/application-managed/execute.mjs'))).digest('hex'),
  '00ddf739e53977ca77cb32a12cd97b18dce7b5594d5a417bae75adba86428687');
const { networkAttempts } = await import(moduleUrl('test/core/sessions/http-local-only.mjs'));
const { execute } = await import(moduleUrl('test/core/sessions/application-managed/execute.mjs'));
const { requireTools, fixed, retainedContinuation } = await import(moduleUrl('test/core/sessions/application-install/binding-policy.mjs'));
const { loadMigrations } = await import(moduleUrl('src/persistence/migrate.mjs'));

test('QA: cleanup acquisition diagnostics preserve uncertain-COMMIT failure and redact wrapped errors', async context => {
  const sentinel = 'QA_SYNTHETIC_PRIVATE_DIAGNOSTIC';
  const migrations = await loadMigrations();
  const identity = { subject_id: fixed.subjectId, issuer: fixed.issuer, external_subject: fixed.externalSubject,
    client_id: fixed.subjectId, partner_id: null, role: 'client' };
  const metadata = { roles: [fixed.runtimeRole, fixed.operatorRole].map(name => ({ name, login: false, super: false,
    createdb: false, createrole: false, inherit: false, replication: false, bypassrls: false, config: null })),
    unexpected_memberships: [], ledger: migrations.map((entry, index) => ({ name: entry.name, checksum: entry.checksum, version: index + 1 })) };
  const pg = requireTools('pg');
  const original = pg.Pool;
  try {
    for (const [cleanupError, expected] of [
      [Object.assign(new Error(sentinel), { code: 'ENETUNREACH', detail: sentinel }), 'ENETUNREACH'],
      [new Error(`${sentinel}: EHOSTUNREACH timeout`, { cause: { code: '28P01', password: sentinel } }), 'OTHER'],
    ]) {
      const observed = { pools: 0, connects: 0, queries: 0, alters: 0, commits: 0, rollbacks: 0, releases: 0, closes: 0 };
      pg.Pool = class extends EventEmitter {
        constructor(options) { super(); this.options = options; this.number = ++observed.pools; }
        async connect() {
          observed.connects += 1;
          if (this.number === 2) throw cleanupError;
          const raw = new EventEmitter();
          raw.connectionParameters = { ...this.options };
          raw.connection = { stream: { encrypted: true, authorized: true, getProtocol: () => 'TLSv1.3' } };
          raw.release = () => { observed.releases += 1; };
          raw.query = async statement => {
            observed.queries += 1;
            if (statement.includes('pg_try_advisory_lock')) return { rows: [{ role: 'postgres', database: 'postgres', version: '170006', locked: true }] };
            if (statement.includes('AS digest, metadata')) return { rows: [{ digest: fixed.installedDigest, metadata }] };
            if (statement.includes('AS original_approval')) return { rows: [{ users: [{ revision: 1, data: { id: fixed.subjectId } }],
              history: [{ revision: 1, data: { id: fixed.subjectId } }], approval: [identity], mapping: [identity],
              principal: [{ ...identity, enabled: true, bootstrap_id: retainedContinuation.approvalId }],
              bootstrap_audit: [{ request_id: '079e261b-2a44-42cc-bc3d-57411937e1df', operator_role: fixed.operatorRole }],
              original_approval: 1, capabilities: 0, assignments: 0 }] };
            if (statement.includes('AS sessions')) return { rows: [{ sessions: 0, provider_sessions: 0, connections: 0, fence: 1, expired: 2, hook: fixed.hookBodySha256 }] };
            if (statement.includes('AS expiry')) return { rows: [{ expiry: new Date(Date.now() + 900000).toISOString() }] };
            if (statement.startsWith('ALTER ROLE')) observed.alters += 1;
            if (statement === 'COMMIT') {
              observed.commits += 1;
              throw Object.assign(new Error(sentinel), { code: '40001', query: sentinel });
            }
            if (statement === 'ROLLBACK') observed.rollbacks += 1;
            return { rows: [] };
          };
          return raw;
        }
        async end() { observed.closes += 1; }
      };
      const credentials = { ownerPassword: 'Synthetic.Owner.only', passwordA: 'Synthetic.A.only' };
      const report = await execute({ runId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }, 'unused', 'unused', credentials);
      assert.equal(report.status, 'FAILED_RECONCILE');
      assert.equal(report.primary, 'PROOF_FAILED');
      assert.equal(report.cleanup, 'PROOF_FAILED');
      assert.equal(report.provisioningCommitUnknown, true);
      assert.equal(report.proof, null);
      assert.equal(report.ownerConnections, 2);
      assert.equal(report.ownerSql, 12);
      assert.equal(report.runtimeCredentialDenied, false);
      assert.equal(report.passwordClearedAcknowledged, false);
      assert.deepEqual(report.ownerDiagnostics, { work: null, cleanup: { stage: 'ACQUIRE_OR_SOCKET_VERIFY', errorClass: expected } });
      assert.deepEqual(observed, { pools: 2, connects: 2, queries: 12, alters: 1, commits: 1, rollbacks: 1, releases: 1, closes: 2 });
      assert.deepEqual(credentials, { ownerPassword: undefined, passwordA: undefined });
      for (const secret of [sentinel, 'Synthetic.Owner.only', 'Synthetic.A.only', '28P01', '40001']) assert.equal(JSON.stringify(report).includes(secret), false);
      context.diagnostic(JSON.stringify({ status: report.status, primary: report.primary, cleanup: report.cleanup,
        provisioningCommitUnknown: report.provisioningCommitUnknown, diagnostics: report.ownerDiagnostics, observed }));
    }
  } finally {
    pg.Pool = original;
    assert.deepEqual(networkAttempts, []);
    context.diagnostic('Pool restored; simulated SQL only; zero external requests, database/child launches, claims or private input.');
  }
});
