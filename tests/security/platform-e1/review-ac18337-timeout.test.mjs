import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Duplex } from 'node:stream';
import { pathToFileURL } from 'node:url';

const root = process.env.CORE05_OWNER_DIAGNOSTICS_ROOT;
assert.ok(root, 'CORE05_OWNER_DIAGNOSTICS_ROOT must identify the reviewed candidate');
const backend = join(root, 'imulab-backend');
const moduleUrl = path => pathToFileURL(join(backend, path));
const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex');
assert.equal(sha256(join(backend, 'test/core/sessions/application-managed/execute.mjs')),
  '70e44eeb89e5e31293dd20a71ee08b25e83c566623a5bbb4726bfc63aa1e8713');
const { networkAttempts } = await import(moduleUrl('test/core/sessions/http-local-only.mjs'));
const { execute } = await import(moduleUrl('test/core/sessions/application-managed/execute.mjs'));
const { requireTools } = await import(moduleUrl('test/core/sessions/application-install/binding-policy.mjs'));
assert.equal(sha256(requireTools.resolve('pg-pool')), '6f304776edaabde2954cbf8c4366fa6d9512bfba0e408e78cc56b3c46c69d058');
assert.equal(sha256(join(requireTools.resolve('pg'), '..', 'client.js')),
  '992c12d10cd42ece06b0b224601fa783a02ed08f3ace8bd8089cc441b6308abf');

test('QA: installed driver timeout reaches actual parent as DRIVER_CONNECTION_TIMEOUT', { timeout: 10000 }, async context => {
  const pg = requireTools('pg');
  const original = pg.Pool;
  const observed = { simulatedConnects: 0, writes: 0, destroys: 0, poolCloses: 0 };
  let driverError;
  class StalledTransport extends Duplex {
    setNoDelay() { return this; }
    connect() { observed.simulatedConnects += 1; return this; }
    _read() {}
    _write(bytes, encoding, callback) { observed.writes += 1; callback(); }
    _destroy(error, callback) { observed.destroys += 1; callback(error); }
  }
  pg.Pool = class extends original {
    constructor(options) {
      assert.equal(options.connectionTimeoutMillis, 5000);
      super({ ...options, stream: new StalledTransport() });
    }
    async connect() {
      try { return await super.connect(); }
      catch (error) { driverError = error; throw error; }
    }
    async end() { observed.poolCloses += 1; return super.end(); }
  };
  const credentials = { ownerPassword: 'Synthetic.Owner.only', passwordA: 'Synthetic.A.only' };
  try {
    const report = await execute({ runId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }, 'unused', 'unused', credentials);
    assert.ok(driverError instanceof Error);
    assert.equal(driverError.message, 'Connection terminated due to connection timeout');
    assert.equal(driverError.code, undefined);
    assert.equal(driverError.cause.message, 'Connection terminated unexpectedly');
    assert.equal(driverError.cause.code, undefined);
    assert.equal(report.status, 'FAILED_RECONCILE');
    assert.equal(report.primary, 'PROOF_FAILED');
    assert.equal(report.cleanup, null);
    assert.equal(report.ownerConnections, 1);
    assert.equal(report.ownerSql, 0);
    assert.equal(report.proof, null);
    assert.equal(report.runtimeCredentialDenied, false);
    assert.equal(report.passwordClearedAcknowledged, false);
    assert.deepEqual(report.ownerDiagnostics, { work: { stage: 'ACQUIRE_OR_SOCKET_VERIFY', errorClass: 'DRIVER_CONNECTION_TIMEOUT' }, cleanup: null });
    assert.deepEqual(observed, { simulatedConnects: 1, writes: 0, destroys: 1, poolCloses: 1 });
    assert.deepEqual(credentials, { ownerPassword: undefined, passwordA: undefined });
    for (const secret of [driverError.message, driverError.cause.message, 'Synthetic.Owner.only', 'Synthetic.A.only']) {
      assert.equal(JSON.stringify(report).includes(secret), false);
    }
    context.diagnostic(JSON.stringify({ status: report.status, primary: report.primary, diagnostics: report.ownerDiagnostics,
      driverCodePresent: driverError.code !== undefined, causeCodePresent: driverError.cause.code !== undefined, observed }));
  } finally {
    pg.Pool = original;
    assert.deepEqual(networkAttempts, []);
    context.diagnostic('Actual pinned pool/client and unchanged 5000ms timers; in-memory stalled transport only, no socket or database.');
  }
});
