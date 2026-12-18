import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import https from 'node:https';

const root = process.env.CORE05_APPLICATION_MANAGED_ROOT;
assert.ok(root, 'CORE05_APPLICATION_MANAGED_ROOT must identify the reviewed candidate');
const backend = join(root, 'imulab-backend');
const moduleUrl = path => pathToFileURL(join(backend, path));
for (const [path, digest] of [
  ['test/core/sessions/application-managed/dispatch.mjs', '0158eb6779bbaaaf32e3576639fc4d414e6df03dd5698aafaa64f3aba74803e2'],
  ['test/core/sessions/application-managed/policy.mjs', 'e8779432db24859dc0d32a1c38c0ce0497468b6cbd36d5b744f3da9814c07cd5'],
  ['src/auth/supabaseProvider.mjs', 'e64658d5805a811309725257acfbd5c2c88ee37e914960b56f1818ca4199d698'],
]) assert.equal(createHash('sha256').update(readFileSync(join(backend, path))).digest('hex'), digest);

const { networkAttempts } = await import(moduleUrl('test/core/sessions/http-local-only.mjs'));
const { dispatchBudget, guardHttps, providerLogin } = await import(moduleUrl('test/core/sessions/application-managed/dispatch.mjs'));
const { fixed, caps } = await import(moduleUrl('test/core/sessions/application-managed/policy.mjs'));
const { createSupabaseProvider } = await import(moduleUrl('src/auth/supabaseProvider.mjs'));

test('QA: native adapter shares login/logout accounting and cannot redispatch uncertain logout', { timeout: 5000 }, async context => {
  let now = 0;
  const budget = dispatchBudget(() => now);
  const nativeCalls = [];
  const token = `${Buffer.from(JSON.stringify({ alg: 'ES256', kid: 'qa-local-only' })).toString('base64url')}.e30.c3ludGhldGlj`;
  const previous = https.request;
  https.request = (options, receive) => {
    nativeCalls.push(`${options.method} ${options.path}`);
    const outgoing = new EventEmitter();
    outgoing.destroy = () => {};
    outgoing.end = (body, complete) => {
      complete?.();
      queueMicrotask(() => {
        if (options.path.includes('/logout')) {
          outgoing.emit('error', new Error('Synthetic acknowledgement lost after dispatch'));
          return;
        }
        const incoming = new EventEmitter();
        incoming.statusCode = 200;
        incoming.headers = { 'content-type': 'application/json' };
        incoming.destroy = () => {};
        receive(incoming);
        incoming.emit('data', Buffer.from(JSON.stringify(options.path.includes('/token')
          ? { access_token: token, user: { id: fixed.externalSubject } }
          : { id: fixed.externalSubject, is_anonymous: false })));
        incoming.emit('end');
      });
    };
    return outgoing;
  };
  const restore = guardHttps(budget);
  try {
    const configuration = { projectRef: fixed.projectRef, issuer: fixed.issuer, jwksUrl: `${fixed.issuer}/.well-known/jwks.json`,
      publishableKey: 'sb_publishable_QaLocalOnly', budgets: { requestMs: 1000, responseBytes: 65536, headerBytes: 16384,
        jwksCacheMs: 60000, jwksCooldownMs: 1000, jwksMaxKeys: 16 } };
    const signal = AbortSignal.timeout(3000);
    assert.equal(await providerLogin(configuration, 'Synthetic.password.only', signal), token);
    await assert.rejects(providerLogin(configuration, 'Synthetic.password.only', signal), { packageCode: 'BUDGET_EXHAUSTED' });
    const provider = createSupabaseProvider(configuration).provider;
    assert.equal((await provider.check(token, { signal })).status, 'valid');
    await assert.rejects(provider.signOut(token, { signal }), { code: 'AUTHENTICATION_UNAVAILABLE' });
    await assert.rejects(provider.signOut(token, { signal }), { code: 'AUTHENTICATION_UNAVAILABLE' });
    now = caps.workMs;
    await assert.rejects(provider.check(token, { signal }), { code: 'AUTHENTICATION_UNAVAILABLE' });
    assert.deepEqual(nativeCalls, ['POST /auth/v1/token?grant_type=password', 'GET /auth/v1/user', 'POST /auth/v1/logout?scope=local']);
    assert.deepEqual(budget.snapshot(), { https: 3, login: 1, jwks: 0, user: 1, logout: 1, sql: 0, connections: 0, http: 0 });
    assert.deepEqual(networkAttempts, []);
    context.diagnostic('Three intercepted native dispatches; repeat login/logout and expired check refused; zero external calls. No TLS or signature proof claimed.');
  } finally {
    restore();
    https.request = previous;
  }
});
