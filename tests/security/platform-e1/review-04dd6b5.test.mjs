import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import https from 'node:https';

const root = process.env.CORE05_APPLICATION_RECOVERY_ROOT;
assert.ok(root, 'CORE05_APPLICATION_RECOVERY_ROOT must identify the reviewed candidate');
const backend = join(root, 'imulab-backend');
const moduleUrl = path => pathToFileURL(join(backend, path));
assert.equal(createHash('sha256').update(readFileSync(join(backend, 'test/core/sessions/application-recovery/recovery.mjs'))).digest('hex'),
  '115a82eba7dad9097d4946ece89fcadae301b82bca81c4417b1e8f0690b152b0');
const { networkAttempts } = await import(moduleUrl('test/core/sessions/http-local-only.mjs'));
const { recover } = await import(moduleUrl('test/core/sessions/application-recovery/recovery.mjs'));
const { fixed } = await import(moduleUrl('test/core/sessions/application-recovery/policy.mjs'));
const { generateKeyPair, exportJWK, SignJWT } = await import(moduleUrl('node_modules/jose/dist/webapi/index.js'));

test('QA: malformed JWK ext stops recovery before global signout', { timeout: 5000 }, async context => {
  const pair = await generateKeyPair('ES256', { extractable: true });
  const key = { ...await exportJWK(pair.publicKey), kid: 'qa-recovery-ext', alg: 'ES256', use: 'sig' };
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ iss: fixed.issuer, aud: 'authenticated', sub: fixed.externalSubject,
    session_id: randomUUID(), iat: now, exp: now + 900, role: 'authenticated', aal: 'aal1', is_anonymous: false })
    .setProtectedHeader({ alg: 'ES256', kid: key.kid }).sign(pair.privateKey);
  const previous = https.request;
  const observations = [];
  try {
    for (const extension of [true, 'true']) {
      const calls = [];
      https.request = (options, receive) => {
        calls.push(`${options.method} ${options.path}`);
        const number = calls.length;
        const outgoing = new EventEmitter();
        outgoing.destroy = () => {};
        outgoing.end = (body, complete) => {
          complete?.();
          queueMicrotask(() => {
            const incoming = new EventEmitter();
            incoming.destroy = () => {};
            incoming.statusCode = number === 4 ? 204 : number === 5 ? 403 : 200;
            const reply = number === 1 ? { access_token: token, user: { id: fixed.externalSubject } }
              : number === 2 ? { keys: [{ ...key, ext: extension }] }
                : number === 3 ? { id: fixed.externalSubject, is_anonymous: false }
                  : number === 5 ? { code: 'session_not_found' } : null;
            const payload = reply === null ? Buffer.alloc(0) : Buffer.from(JSON.stringify(reply));
            incoming.headers = { 'content-type': 'application/json', 'content-length': String(payload.length) };
            receive(incoming);
            if (payload.length) incoming.emit('data', payload);
            incoming.emit('end');
          });
        };
        return outgoing;
      };
      const report = await recover('Synthetic.password.only', Date.now() + 60000);
      const observation = { extensionType: typeof extension, status: report.status, phase: report.phase,
        signatureVerified: report.signatureVerified, globalLogoutAcknowledged: report.globalLogoutAcknowledged,
        dispatches: report.dispatches, calls };
      observations.push(observation);
      context.diagnostic(JSON.stringify(observation));
    }
  } finally {
    https.request = previous;
    assert.deepEqual(networkAttempts, []);
    context.diagnostic('Interception restored; no external network, PostgreSQL, private input or managed action.');
  }
  assert.equal(observations[0].status, 'SIGNOUT_OBSERVED_PENDING_INVENTORY');
  assert.equal(observations[0].dispatches, 5);
  assert.equal(observations[1].status, 'FAILED_RECONCILE', 'Malformed provider key metadata must not authorize cleanup');
  assert.equal(observations[1].phase, 'SIGNATURE');
  assert.equal(observations[1].signatureVerified, false);
  assert.equal(observations[1].globalLogoutAcknowledged, false);
  assert.equal(observations[1].dispatches, 2);
});
