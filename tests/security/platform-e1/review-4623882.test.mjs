import './offline-review-guard.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { networkAttempts } from './offline-review-guard.mjs';

const root = process.env.CORE05_ANCHOR_ROOT;
assert.ok(root, 'CORE05_ANCHOR_ROOT must identify the reviewed immutable archive');
const prefix = 'imulab-backend/test/core/platform-e1/';
const load = (file) => import(pathToFileURL(join(root, prefix, file)));
const { manifest, runE1Probe, sessionAnchorHookBodySha256, sessionAnchorVerifySqlSha256 } = await load('probe.mjs');
const { prepareOperator, validateOperatorBundle, runtimeFiles, identityDigest, projectRef } = await load('operator-policy.mjs');
const sourceCommit = '46238820d61d709e7efe9cc346c0f989dcb19def';
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const epoch = 1900000000000;
const marker = 'QA_ONLY_SYNTHETIC_PRIVATE_MARKER';
const subjects = { A: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', B: 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb' };
const identifiers = ['cccccccc-3333-4333-8333-cccccccccccc', 'dddddddd-4444-4444-8444-dddddddddddd', 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee'];
const credentials = { publishableKey: `sb_publishable_${marker}`, identityA: { email: 'qa-a@example.invalid', expectedSub: subjects.A, password: `${marker}_A` },
  identityB: { email: 'qa-b@example.invalid', expectedSub: subjects.B, password: `${marker}_B` } };
const source = { sourceCommit, ...manifest(), files: Object.fromEntries(runtimeFiles.map((file) => [file, sha256(readFileSync(join(root, file)))])),
  nodeVersion: process.version, nodeExecutableSha256: sha256(readFileSync(process.execPath)) };

function hookReceipt(observedAtMs = epoch) {
  return { schemaVersion: 'core-e1-session-anchor-hook-receipt-v1', projectRef, sourceCommit, observedAtMs,
    evidenceSha256: sha256('SYNTHETIC QA EVIDENCE, NOT A MANAGED RECEIPT'), enabled: true,
    hookBodySha256: sessionAnchorHookBodySha256, verifySqlSha256: sessionAnchorVerifySqlSha256,
    verification: 'post-activation-exact-source-and-acl' };
}

function approvalFixture() {
  const common = { projectRef, observedAtMs: epoch, evidenceSha256: sha256('SYNTHETIC ONLY') };
  const identities = { A: identityDigest(credentials.identityA), B: identityDigest(credentials.identityB) };
  const preflight = JSON.stringify({ ...common, schemaVersion: 'core-e1-preflight-receipt-v1', signup: 'disabled', dataApi: 'disabled', emailHook: 'enabled-constant-denial' });
  const receipts = { preflight,
    noEmail: JSON.stringify({ ...common, schemaVersion: 'core-e1-no-email-receipt-v1', operation: 'synthetic-email-canary', outcome: 'denied-no-delivery', deliveryCount: 0, preflightSha256: sha256(preflight) }),
    inventoryBefore: JSON.stringify({ ...common, schemaVersion: 'core-e1-inventory-before-v1', identities: Object.fromEntries(Object.entries(identities).map(([alias, digest]) =>
      [alias, { identitySha256: digest, classification: 'dedicated-synthetic', activeSessionCount: 0 }])) }),
    sessionAnchorHook: JSON.stringify(hookReceipt()) };
  const approval = { schemaVersion: 'core-e1-operator-approval-v1', runId: 'ffffffff-6666-4666-8666-ffffffffffff', projectRef,
    mode: 'session-anchor', issuedAtMs: epoch, expiresAtMs: epoch + 900000, source, identities,
    receipts: Object.fromEntries(Object.entries(receipts).map(([name, raw]) => [name, sha256(raw)])), cleanup: 'separate-operator-inventory-required' };
  return { approval, receipts };
}

function prepare(fixture, now = epoch, withCredentials = true) {
  const approval = JSON.stringify(fixture.approval);
  const input = JSON.stringify({ approval, receipts: fixture.receipts, ...(withCredentials ? { credentials } : {}) });
  return (withCredentials ? prepareOperator : validateOperatorBundle)(input, sha256(approval), source, now);
}

function provider(options = {}) {
  const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwks = { keys: [{ ...keys.publicKey.export({ format: 'jwk' }), kid: 'qa-key', use: 'sig', alg: 'ES256' }] };
  const prepared = prepare(approvalFixture());
  const config = { ...prepared.config, evidenceClass: 'local_injected' };
  let clock = epoch;
  const now = options.now ?? (() => clock);
  const calls = [];
  const rows = [];
  const refreshes = new Map();
  const secrets = [...Object.values(credentials.identityA), ...Object.values(credentials.identityB), credentials.publishableKey];
  const response = (status, body) => new Response(body === null ? null : JSON.stringify(body), { status });
  const issue = (row, refresh) => {
    const claims = { iss: `${config.authOrigin}/auth/v1`, aud: 'authenticated', sub: row.subject, session_id: row.id.toUpperCase(),
      role: 'authenticated', aal: 'aal1', is_anonymous: false, iat: Math.floor(now() / 1000), exp: Math.floor(now() / 1000) + 900,
      imulab_session_started_ms: row.originalMilliseconds };
    options.changeClaims?.(claims, { refresh, index: rows.indexOf(row), now: now() });
    const head = Buffer.from(JSON.stringify({ alg: 'ES256', kid: 'qa-key' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const signature = sign('sha256', Buffer.from(`${head}.${body}`), { key: keys.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    const access = `${head}.${body}.${signature}`;
    const refreshToken = `${marker}_refresh_${calls.length}`;
    secrets.push(access, refreshToken, row.id, claims.session_id);
    refreshes.set(refreshToken, row);
    return response(200, { access_token: access, refresh_token: refreshToken, user: { id: row.subject }, privateMarker: marker });
  };
  const transport = async (url, request) => {
    const route = url.slice(`${config.authOrigin}/auth/v1`.length);
    calls.push(route);
    if (options.latencyMs) await new Promise((resolve) => setTimeout(resolve, options.latencyMs));
    if (route === '/.well-known/jwks.json') return response(200, options.rotateKey && calls.length === 1 ? { keys: [] } : jwks);
    if (route === '/token?grant_type=password') {
      const body = JSON.parse(request.body);
      const identity = [credentials.identityA, credentials.identityB].find((candidate) => candidate.email === body.email && candidate.password === body.password);
      assert.ok(identity);
      const row = { id: identifiers[rows.length], subject: identity.expectedSub, originalMilliseconds: Math.floor(epoch - 876.345), active: true };
      rows.push(row);
      if (options.unknownIssuance) return response(503, { secret: marker });
      return issue(row, false);
    }
    if (route === '/token?grant_type=refresh_token') return issue(refreshes.get(JSON.parse(request.body).refresh_token), true);
    const claims = JSON.parse(Buffer.from(request.headers.Authorization.slice(7).split('.')[1], 'base64url'));
    const row = rows.find((candidate) => candidate.id === claims.session_id.toLowerCase() && candidate.subject === claims.sub);
    if (!row?.active) return response(403, { code: 403, error_code: 'session_not_found', message: marker });
    if (route === '/user') return response(200, { id: row.subject, is_anonymous: false, secret: marker });
    assert.equal(route, '/logout?scope=local');
    if (options.cleanupFailure) return response(503, { secret: marker });
    row.active = false;
    return response(204, null);
  };
  const fixture = { config, bindings: prepared.bindings, transport, now,
    inventoryWait: async (duration) => { assert.equal(duration, 45000); clock += duration; } };
  return { fixture, rows, calls, secrets };
}

function safeReport(report, context) {
  const raw = JSON.stringify(report);
  for (const secret of [...context.secrets, marker]) assert.equal(raw.includes(secret), false);
  assert.equal(report.core05Accepted, false);
  assert.equal(report.applicationStatus, null);
  assert.equal(report.applicationChanges, null);
  assert.equal(report.cleanup.residualResourceCount, null);
  assert.deepEqual(networkAttempts, []);
}

function inventoryMatches(report, inventory) {
  const window = report.inventoryWindow;
  if (report.status !== 'OBSERVED_NOT_ACCEPTED' || window?.status !== 'COMPLETED' || inventory.length !== 3) return false;
  const unique = new Set(inventory.map((row) => `${row.subject_sha256}:${row.session_sha256}`));
  if (unique.size !== 3 || new Set(inventory.map((row) => row.session_sha256)).size !== 3) return false;
  return report.sessionAnchor.samples.length === 4 && report.sessionAnchor.samples.every((sample) => inventory.some((row) =>
    row.athlete_alias === sample.alias[0] && row.subject_sha256 === sample.subjectSha256 && row.session_sha256 === sample.sessionSha256 &&
    row.source_valid === true && row.original_created_ms === sample.originalMilliseconds && Number.isSafeInteger(row.original_created_ms) &&
    row.observed_at_ms >= window.openedAtMs && row.observed_at_ms < Math.min(window.closedAtMs, window.scheduledCloseAtMs)));
}

test('QA: independent signed provider, canonical inventory matching and adverse comparison fixtures', async () => {
  const context = provider();
  const report = await runE1Probe(context.fixture);
  const inventory = context.rows.map((row) => ({ athlete_alias: row.subject === subjects.A ? 'A' : 'B', subject_sha256: sha256(row.subject),
    session_sha256: sha256(row.id), original_created_ms: row.originalMilliseconds, source_valid: true, observed_at_ms: epoch + 20000 }));
  assert.equal(report.reason, 'SESSION_ANCHOR_OBSERVATIONS_ONLY');
  assert.equal(context.calls.length, 16);
  assert.equal(report.sessionAnchor.sourceAuthoritative, false);
  assert.equal(report.sessionAnchor.inventoryComparison, 'SEPARATE_TL_READ_ONLY_COMPARISON_REQUIRED');
  assert.equal(inventoryMatches(report, inventory), true);
  assert.equal(new Set(report.sessionAnchor.samples.map((sample) => sample.originalMilliseconds)).size, 1);
  assert.equal(report.sessionAnchor.samples[0].sessionSha256, report.sessionAnchor.samples[3].sessionSha256);
  assert.equal(inventoryMatches(report, inventory.slice(1)), false);
  for (const patch of [{ subject_sha256: sha256(subjects.B) }, { session_sha256: sha256('other') }, { original_created_ms: epoch },
    { source_valid: false }, { original_created_ms: null }, { observed_at_ms: epoch - 1 }, { observed_at_ms: epoch + 45000 }]) {
    const changed = structuredClone(inventory); Object.assign(changed[0], patch);
    assert.equal(inventoryMatches(report, changed), false);
  }
  assert.equal(inventoryMatches(report, [inventory[0], inventory[0], inventory[2]]), false);
  assert.equal(context.rows.some((row) => row.active), false);
  safeReport(report, context);
});

test('QA: claim type and issuance-second boundaries reject without trusting metadata', async () => {
  const mutations = [true, [], {}, epoch + 1000];
  for (const value of mutations) {
    const context = provider({ now: () => epoch + 5000, changeClaims: (claims) => {
      claims.iat = epoch / 1000; claims.exp = claims.iat + 900; claims.imulab_session_started_ms = value;
    } });
    const report = await runE1Probe(context.fixture);
    assert.equal(report.reason, 'SESSION_ANCHOR_INVALID');
    assert.equal(report.inventoryWindow, undefined);
    assert.equal(context.rows.some((row) => row.active), false);
    safeReport(report, context);
  }
  const context = provider({ changeClaims: (claims) => { claims.user_metadata = { imulab_session_started_ms: claims.imulab_session_started_ms }; delete claims.imulab_session_started_ms; } });
  const report = await runE1Probe(context.fixture);
  assert.equal(report.reason, 'SESSION_ANCHOR_INVALID');
  safeReport(report, context);
});

test('QA: case-folded cross-subject session collision and refresh mutation never open inventory', async () => {
  for (const fault of ['cross-subject', 'refresh-session', 'refresh-anchor']) {
    const context = provider({ changeClaims: (claims, state) => {
      if (fault === 'cross-subject' && state.index === 2) claims.session_id = identifiers[0];
      if (state.refresh && fault === 'refresh-session') claims.session_id = identifiers[1];
      if (state.refresh && fault === 'refresh-anchor') claims.imulab_session_started_ms += 1;
    } });
    const report = await runE1Probe(context.fixture);
    assert.equal(report.status, 'BLOCKED');
    assert.equal(report.inventoryWindow, undefined);
    if (fault === 'refresh-session') assert.equal(report.cleanup.status, 'OPERATOR_RECONCILIATION_REQUIRED');
    if (fault === 'refresh-anchor') assert.equal(report.reason, 'SESSION_ANCHOR_CHANGED');
    safeReport(report, context);
  }
});

test('QA: rebound hook receipt still enforces exact fields, freshness and approval ceiling', () => {
  for (const withCredentials of [false, true]) {
    const valid = approvalFixture();
    assert.equal(prepare(valid, epoch, withCredentials).approval?.mode ?? 'session-anchor', 'session-anchor');
    for (const patch of [{ extra: 'unexpected' }, { enabled: 'true' }, { evidenceSha256: marker }, { observedAtMs: epoch - 900001 },
      { observedAtMs: epoch + 1 }, { sourceCommit: '0'.repeat(40) }]) {
      const changed = approvalFixture();
      changed.receipts.sessionAnchorHook = JSON.stringify({ ...hookReceipt(), ...patch });
      changed.approval.receipts.sessionAnchorHook = sha256(changed.receipts.sessionAnchorHook);
      assert.throws(() => prepare(changed, epoch, withCredentials));
    }
    const aged = approvalFixture();
    aged.receipts.sessionAnchorHook = JSON.stringify(hookReceipt(epoch - 900000));
    aged.approval.receipts.sessionAnchorHook = sha256(aged.receipts.sessionAnchorHook);
    assert.doesNotThrow(() => prepare(aged, epoch, withCredentials));
    assert.throws(() => prepare(aged, epoch + 1, withCredentials), { operatorCode: 'RECEIPT_INVALID' });
    const ceiling = approvalFixture(); ceiling.approval.expiresAtMs = epoch + 119999;
    assert.throws(() => prepare(ceiling, epoch, withCredentials), { operatorCode: 'APPROVAL_EXPIRED_OR_CLOCK_INVALID' });
    const tampered = approvalFixture(); tampered.receipts.sessionAnchorHook += ' ';
    assert.throws(() => prepare(tampered, epoch, withCredentials), { operatorCode: 'RECEIPT_BINDING_MISMATCH' });
  }
  assert.deepEqual(networkAttempts, []);
});

test('QA: 17 near-limit requests plus fixed managed-branch window stay below 120s in virtual time', async (testContext) => {
  testContext.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: epoch });
  const context = provider({ rotateKey: true, latencyMs: 2999, now: () => Date.now() });
  context.fixture.config.evidenceClass = 'managed_provider';
  delete context.fixture.inventoryWait;
  const pending = runE1Probe(context.fixture);
  await nextTurn();
  for (let request = 0; request < 11; request += 1) { testContext.mock.timers.tick(2999); await nextTurn(); }
  assert.equal(context.calls.length, 11);
  assert.equal(context.rows.filter((row) => row.active).length, 3);
  testContext.mock.timers.tick(44999); await nextTurn();
  assert.equal(context.calls.length, 11);
  testContext.mock.timers.tick(1); await nextTurn();
  for (let request = 0; request < 6; request += 1) { testContext.mock.timers.tick(2999); await nextTurn(); }
  const report = await pending;
  assert.equal(report.status, 'OBSERVED_NOT_ACCEPTED');
  assert.equal(report.transportCalls, 17);
  assert.equal(report.inventoryWindow.closedAtMs - report.inventoryWindow.openedAtMs, 45000);
  assert.equal(Date.now() - epoch, 95983);
  assert.equal(context.rows.some((row) => row.active), false);
  safeReport(report, context);
});

test('QA: cancellation before mutation and during inventory preserve failure and cleanup boundaries', async () => {
  for (const when of ['before', 'during']) {
    const context = provider();
    const cancellation = new AbortController(); context.fixture.signal = cancellation.signal;
    if (when === 'before') cancellation.abort();
    else context.fixture.inventoryWait = async () => { cancellation.abort(marker); };
    const report = await runE1Probe(context.fixture);
    assert.equal(report.status, 'BLOCKED');
    assert.equal(report.reason, 'INVENTORY_WINDOW_INTERRUPTED');
    assert.equal(report.cleanup.status, when === 'before' ? 'NOT_NEEDED' : 'ACKNOWLEDGED_NOT_INVENTORIED');
    assert.equal(context.calls.length, when === 'before' ? 0 : 16);
    assert.equal(context.rows.some((row) => row.active), false);
    safeReport(report, context);
  }
});

test('QA: unknown issuance and failed cleanup never claim residual zero or retry', async () => {
  for (const option of ['unknownIssuance', 'cleanupFailure']) {
    const context = provider({ [option]: true });
    const report = await runE1Probe(context.fixture);
    assert.equal(report.status, 'BLOCKED');
    assert.equal(report.cleanup.status, 'OPERATOR_RECONCILIATION_REQUIRED');
    assert.ok(context.rows.some((row) => row.active));
    assert.equal(context.calls.length, option === 'unknownIssuance' ? 2 : 16);
    if (option === 'unknownIssuance') assert.equal(report.inventoryWindow, undefined);
    else assert.equal(report.reason, 'CLEANUP_UNCERTAIN');
    safeReport(report, context);
  }
});
