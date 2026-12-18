import { networkAttempts } from './offline-review-guard.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.CORE05_PROVIDER_ROOT;
assert.ok(root, 'CORE05_PROVIDER_ROOT must identify the reviewed candidate');
const backend = join(root, 'imulab-backend');
const adapterPath = join(backend, 'src/auth/supabaseProvider.mjs');
assert.equal(createHash('sha256').update(readFileSync(adapterPath)).digest('hex'),
  'e64658d5805a811309725257acfbd5c2c88ee37e914960b56f1818ca4199d698');
const { createSupabaseProvider } = await import(pathToFileURL(adapterPath));
const { generateKeyPair, exportJWK, SignJWT } = await import(pathToFileURL(join(backend, 'node_modules/jose/dist/webapi/index.js')));

test('QA: malformed provider JWK ext must remain uncertainty503', async context => {
  const issuer = 'https://abcdefghijklmnopqrst.supabase.co/auth/v1';
  const nowMs = 1900000000000;
  const keys = await generateKeyPair('ES256', { extractable: true });
  const publicKey = { ...await exportJWK(keys.publicKey), kid: 'qa-ext', alg: 'ES256', use: 'sig' };
  const claims = { iss: issuer, aud: 'authenticated', sub: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    session_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', iat: nowMs / 1000, exp: nowMs / 1000 + 900,
    role: 'authenticated', aal: 'aal1', is_anonymous: false, imulab_session_started_ms: nowMs - 5000 };
  const token = await new SignJWT(claims).setProtectedHeader({ alg: 'ES256', kid: publicKey.kid }).sign(keys.privateKey);
  let calls = 0;
  const adapter = extension => createSupabaseProvider({ projectRef: 'abcdefghijklmnopqrst', issuer,
    jwksUrl: `${issuer}/.well-known/jwks.json`, publishableKey: 'sb_publishable_QA_SYNTHETIC_ONLY',
    budgets: { requestMs: 1000, responseBytes: 32768, headerBytes: 8192, jwksCacheMs: 60000,
      jwksCooldownMs: 20, jwksMaxKeys: 8 } }, { transport: async (url, options) => {
    calls += 1;
    assert.equal(url, `${issuer}/.well-known/jwks.json`);
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify({ keys: [{ ...publicKey, ext: extension }] }),
      { headers: { 'content-type': 'application/json' } });
  } });
  assert.deepEqual(await adapter(true).verify(token, { nowMs, issuer }), claims);
  const outcome = await adapter('true').verify(token, { nowMs, issuer }).then(
    () => ({ unexpectedSuccess: true }), error => ({ code: error.code, status: error.status }));
  assert.equal(calls, 2);
  assert.deepEqual(networkAttempts, []);
  context.diagnostic(`healthy control passed; two injected JWKS replies; zero network attempts; malformed outcome ${JSON.stringify(outcome)}`);
  assert.deepEqual(outcome, { code: 'AUTHENTICATION_UNAVAILABLE', status: 503 });
});
