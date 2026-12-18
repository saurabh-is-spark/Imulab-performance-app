import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const root = process.env.CORE05_APPLICATION_HTTP_ROOT;
assert.ok(root, 'CORE05_APPLICATION_HTTP_ROOT must identify the reviewed candidate');
const backend = join(root, 'imulab-backend');
const handlerPath = join(backend, 'src/handlers/sessionHandlers.mjs');
assert.equal(createHash('sha256').update(readFileSync(handlerPath)).digest('hex'),
  '463bae2e88e9c418ab1e21a1ad00c8ce53ec9dba8ab1141adaeeec0b7b4ddaa8');
const { networkAttempts } = await import(pathToFileURL(join(backend, 'test/core/sessions/http-local-only.mjs')));
const { httpFixture } = await import(pathToFileURL(join(backend, 'test/core/sessions/application-http-fixture.mjs')));

test('QA: elapsed HTTP deadline suppresses a committed own-session DTO before a delayed timer callback', { timeout: 20000 }, async context => {
  const fixture = await httpFixture();
  const store = fixture.store;
  try {
    const input = await fixture.reset();
    const activation = await fixture.open();
    assert.equal((await activation.request({ method: 'POST', token: input.request.token })).status, 200);
    await activation.close();
    const requestMs = 500;
    const application = await fixture.open({ budgets: { requestMs, poolMs: 400, sqlMs: 400, authMs: 400 } });
    let commitAcknowledged = false;
    let stalledMs = 0;
    store.state.afterSql = (kind, sql) => {
      if (kind !== 'runtime' || sql !== 'COMMIT') return;
      commitAcknowledged = true;
      const started = performance.now();
      while (performance.now() - started < 350) {}
      stalledMs = performance.now() - started;
    };
    const started = performance.now();
    const response = await new Promise((resolve, reject) => {
      const outgoing = http.request({ socketPath: application.socketPath, method: 'GET', path: '/auth/session', agent: false,
        headers: { Authorization: `Bearer ${input.request.token}`, 'Content-Type': 'application/json', 'Content-Length': 2 } }, incoming => {
        const chunks = [];
        incoming.on('data', chunk => chunks.push(chunk));
        incoming.on('error', reject);
        incoming.on('end', () => {
          const text = Buffer.concat(chunks).toString();
          resolve({ status: incoming.statusCode, headers: incoming.headers, text, body: JSON.parse(text) });
        });
      });
      outgoing.on('error', reject);
      outgoing.write('{');
      void delay(200).then(() => outgoing.end('}'));
    });
    const elapsedMs = performance.now() - started;
    const protectedBody = Object.hasOwn(response.body, 'user');
    context.diagnostic(JSON.stringify({ requestMs, elapsedMs, stalledMs, commitAcknowledged,
      status: response.status, protectedBody, retryable: response.body.error?.retryable, externalAttempts: networkAttempts.length }));
    assert.equal(commitAcknowledged, true);
    assert.ok(elapsedMs > requestMs);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal(response.status, 503, 'Expired HTTP request must not return a protected success after COMMIT');
    assert.equal(protectedBody, false);
    assert.equal(response.body.error.retryable, false, 'A late acknowledged commit is not safe to replay');
  } finally {
    store.state.afterSql = null;
    assert.equal((await store.admin.query(`SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL`)).rows[0].count, 0);
    await fixture.dispose();
    assert.equal(existsSync(store.database.directory), false);
    assert.deepEqual(networkAttempts, []);
    context.diagnostic('Disposable PostgreSQL/private HTTP sockets removed; no external network or managed calls.');
  }
});
