// Execute the real shared provider with a synthetic fetch boundary; no network.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import test from 'node:test';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const require = createRequire(`${root}/imulab-client/package.json`);
const ts = require('typescript');
const relative = 'imulab-client/services/providers/httpBackend.ts';
const source = process.env.IMULAB_CLIENT_ERROR_TEST_REF
  ? execFileSync('git', ['show', `${process.env.IMULAB_CLIENT_ERROR_TEST_REF}:${relative}`], { cwd: root, encoding: 'utf8' })
  : readFileSync(`${root}/${relative}`, 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const sentinel = 'SYNTHETIC_PRIVATE_health_email_credential';

function backend(transport) {
  const module = { exports: {} };
  const calls = [];
  vm.runInNewContext(code, {
    module, exports: module.exports, URLSearchParams,
    require(name) {
      if (name === '../../lib/apiBaseUrl') return {
        fetchWithTimeout: async (...args) => { calls.push(args); return transport(...args); },
      };
      if (name === './garminHold') return {};
      throw new Error('Unexpected test dependency.');
    },
  });
  return { api: module.exports.createHttpBackend('https://staging.example.invalid'), calls };
}

const actions = [
  ['ordinary request', api => api.getUserByEmail(`${sentinel}@example.invalid`)],
  ['optional workspace', api => api.getPartnerCoachWorkspace(sentinel)],
  ['login', api => api.authenticate(`${sentinel}@example.invalid`, sentinel)],
];

async function safeRejection(action, instance, expectedMessage) {
  await assert.rejects(() => action(instance.api), error => {
    assert.equal(error.message, expectedMessage);
    assert.equal(error.cause, undefined);
    for (const output of [String(error), error.stack, JSON.stringify(error)]) {
      assert.equal(output.includes(sentinel), false);
      assert.equal(output.includes('example.invalid'), false);
      assert.equal(output.includes('/users/by-email'), false);
    }
    return true;
  });
  assert.equal(instance.calls.length, 1, 'Failures must not be retried.');
}

for (const [name, action] of actions) {
  test(`${name}: HTTP failure bodies/paths cannot enter errors or get consumed`, async () => {
    for (const status of [400, 403, 409, 413, 429, 500, 503]) {
      let reads = 0;
      const instance = backend(async () => ({
        status, ok: false,
        async text() { reads++; return sentinel; },
        async json() { reads++; return { error: { message: sentinel, details: sentinel } }; },
      }));
      await safeRejection(action, instance, `Request failed (HTTP ${status}).`);
      assert.equal(reads, 0, 'Error payloads must not be read, even if malformed or large.');
    }
  });

  test(`${name}: network/timeout/string/object rejection is replaced without inspecting it`, async () => {
    let inspected = false;
    const hostile = Object.create(null, {
      message: { get() { inspected = true; throw new Error(sentinel); } },
      toString: { value() { inspected = true; throw new Error(sentinel); } },
    });
    for (const failure of [new Error(sentinel), sentinel, hostile, Object.assign(new Error(sentinel), { name: 'AbortError' })]) {
      const instance = backend(async () => { throw failure; });
      await safeRejection(action, instance, 'The service is unavailable.');
    }
    assert.equal(inspected, false);
  });

  test(`${name}: invalid success JSON cannot leak the parser message`, async () => {
    const instance = backend(async () => new Response(sentinel));
    await safeRejection(action, instance, 'The service returned an invalid response.');
  });
}

test('mutation failure is safe and never retried', async () => {
  const instance = backend(async () => new Response(sentinel, { status: 429 }));
  await safeRejection(api => api.markCommissionsPaid([sentinel]), instance, 'Request failed (HTTP 429).');
});

test('existing nullable login/workspace and no-content behavior is preserved', async () => {
  for (const [action, status, expected] of [
    [api => api.authenticate('synthetic@example.invalid', 'synthetic'), 401, null],
    [api => api.getPartnerCoachWorkspace('synthetic'), 404, null],
    [api => api.getPartnerCoachWorkspace('synthetic'), 204, null],
    [api => api.getPanelsByClientId('synthetic'), 204, undefined],
  ]) {
    const instance = backend(async () => new Response(null, { status }));
    assert.equal(await action(instance.api), expected);
    assert.equal(instance.calls.length, 1);
  }
  const instance = backend(async () => new Response(null, { status: 404 }));
  await safeRejection(api => api.getPanelById('synthetic'), instance, 'Request failed (HTTP 404).');
});

test('successful reads/mutations retain their URL, method, body and values', async () => {
  const instance = backend(async () => new Response(JSON.stringify([{ id: 'synthetic-panel' }])));
  assert.equal(JSON.stringify(await instance.api.getPanelsByClientId('synthetic/id')), '[{"id":"synthetic-panel"}]');
  assert.equal(instance.calls[0][0], 'https://staging.example.invalid/clients/synthetic%2Fid/panels');
  assert.equal(instance.calls[0][1].method, 'GET');
  await instance.api.markCommissionsPaid(['synthetic-commission']);
  assert.equal(instance.calls[1][1].method, 'POST');
  assert.deepEqual(JSON.parse(instance.calls[1][1].body), { commissionIds: ['synthetic-commission'] });
});

test('successful login keeps public projection and request credentials only in the request', async () => {
  const instance = backend(async () => new Response(JSON.stringify({ token: 'synthetic-token', user: {
    id: 'synthetic', name: 'Synthetic Athlete', email: 'synthetic@example.invalid', role: 'client',
    password: sentinel, passwordHash: sentinel,
  } })));
  const session = await instance.api.authenticate('synthetic@example.invalid', 'synthetic-password');
  assert.equal(session.token, 'synthetic-token');
  assert.equal(session.user.id, 'synthetic');
  assert.equal(JSON.stringify(session).includes(sentinel), false);
  assert.deepEqual(JSON.parse(instance.calls[0][1].body), { email: 'synthetic@example.invalid', password: 'synthetic-password' });
});
