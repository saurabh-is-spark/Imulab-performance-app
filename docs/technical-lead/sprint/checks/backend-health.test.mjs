import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import test from 'node:test';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const ts = createRequire(`${root}/imulab-client/package.json`)('typescript');
const sourcePath = 'imulab-client/services/api.ts';
const source = process.env.IMULAB_HEALTH_TEST_REF
  ? execFileSync('git', ['show', `${process.env.IMULAB_HEALTH_TEST_REF}:${sourcePath}`], { cwd: root, encoding: 'utf8' })
  : readFileSync(`${root}/${sourcePath}`, 'utf8');
const js = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;
const secret = 'SYNTHETIC_PRIVATE_RESPONSE';
function fixture(fetch, baseUrl = 'https://synthetic.example.invalid') {
  const module = { exports: {} }, timers = new Map();
  let nextId = 0, calls = 0;
  vm.runInNewContext(js, {
    module, exports: module.exports, AbortController,
    process: { env: { EXPO_PUBLIC_API_BASE_URL: baseUrl } },
    fetch: (...args) => { calls++; return fetch(...args); },
    setTimeout(fn, ms) { assert.equal(ms, 8000); timers.set(++nextId, fn); return nextId; },
    clearTimeout(id) { timers.delete(id); },
    require(name) {
      if (name === './backend') return {};
      if (name === './providers/garminHold') return { rejectGarmin() { throw new Error('Garmin remains unavailable.'); } };
      throw new Error('Unexpected dependency');
    },
  });
  return { check: module.exports.getGarminBackendHealth,
    timerCount: () => timers.size, calls: () => calls,
    expire() { for (const fn of timers.values()) fn(); } };
}
const plain = value => JSON.parse(JSON.stringify(value));

test('only literal true and the expected service identify a healthy backend', async () => {
  const f = fixture(async () => new Response('{"ok":true,"service":"imulab-backend"}'));
  assert.deepEqual(plain(await f.check()), { ok: true, service: 'imulab-backend' });
  assert.equal(f.timerCount(), 0);
  assert.equal(f.calls(), 1);
});

test('false/string/missing/null/foreign-service payloads fail honestly', async () => {
  for (const body of [null, {}, [], { ok: 'false', service: 'imulab-backend' },
    { ok: 'true', service: 'imulab-backend' }, { ok: 1, service: 'imulab-backend' },
    { ok: false, service: 'imulab-backend' }, { ok: true }, { ok: true, service: secret }]) {
    const f = fixture(async () => new Response(JSON.stringify(body)));
    const result = await f.check();
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Backend health could not be verified.');
    assert.equal(JSON.stringify(result).includes(secret), false);
    assert.equal(f.timerCount(), 0);
  }
});

test('network errors are redacted and cleanup does not inspect thrown objects', async () => {
  let inspected = false;
  const hostile = Object.create(null, { name: { get() { inspected = true; throw new Error(secret); } },
    message: { get() { inspected = true; throw new Error(secret); } } });
  for (const error of [new Error(secret), secret, hostile]) {
    const f = fixture(async () => { throw error; });
    assert.deepEqual(plain(await f.check()), { ok: false, error: 'Backend health check is unavailable.' });
    assert.equal(f.timerCount(), 0);
    assert.equal(f.calls(), 1);
  }
  assert.equal(inspected, false);
});

test('malformed success JSON cannot expose parser text', async () => {
  const f = fixture(async () => new Response(secret));
  assert.deepEqual(plain(await f.check()), { ok: false, error: 'Backend health check is unavailable.' });
  assert.equal(f.timerCount(), 0);
});

test('non-success HTTP does not read or expose response body', async () => {
  const f = fixture(async () => ({ status: 503, ok: false,
    json() { assert.fail('Error body read'); } }));
  assert.deepEqual(plain(await f.check()), { ok: false, error: 'HTTP 503' });
  assert.equal(f.timerCount(), 0);
});

test('deadline remains active while response JSON is being read', async () => {
  let reading;
  const ready = new Promise(resolve => { reading = resolve; });
  const f = fixture(async (_url, { signal }) => ({ status: 200, ok: true,
    json: () => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error(secret)), { once: true });
      reading();
    }),
  }));
  const pending = f.check();
  await ready;
  assert.equal(f.timerCount(), 1, 'Reading the body must retain its deadline.');
  f.expire();
  assert.deepEqual(plain(await pending), { ok: false, error: 'Health check timed out. Confirm backend is running.' });
  assert.equal(f.timerCount(), 0);
});

test('missing endpoint neither calls fetch nor allocates a timer', async () => {
  const f = fixture(() => assert.fail('Unexpected fetch'), '');
  assert.equal((await f.check()).ok, false);
  assert.equal(f.calls(), 0);
  assert.equal(f.timerCount(), 0);
});

test('a transport that resolves after abort cannot report late healthy success', async () => {
  let finish;
  const f = fixture(() => new Promise(resolve => { finish = resolve; }));
  const pending = f.check();
  f.expire();
  finish(new Response('{"ok":true,"service":"imulab-backend"}'));
  assert.deepEqual(plain(await pending), { ok: false, error: 'Health check timed out. Confirm backend is running.' });
  assert.equal(f.timerCount(), 0);
});
