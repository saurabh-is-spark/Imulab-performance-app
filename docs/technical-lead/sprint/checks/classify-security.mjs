// Diagnostic inventory only. Does not alter assertions, waive tests or implement runtime policy.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { matrix } from '../../../../tests/security/fixtures/access-matrix.mjs';
import { db, probe, seedSynthetic, snapshotState, vendorCalls, networkAttempts, forbiddenFields } from '../../../../tests/security/harness.mjs';
import { assertInterimCapabilityHeld, assertInterimDenied } from '../../../../tests/security/interim-policy.mjs';

const routes = {
  'GET /admin/wearables/clients': 'Admin route lacks verified actor; an empty stub is not authentication.',
  'GET /clients/:param1/care-plans': 'Client plan route lacks authentication; empty stub.',
  'GET /clients/:param1/panels': 'Client list returns synthetic private markers without a verified actor.',
  'GET /clients/:param1/panels/:param3': 'Client detail returns synthetic private markers without a verified actor.',
  'GET /clients/:param1/partners/:param3/consent': 'Consent metadata is selected by path IDs without a verified actor.',
  'GET /clients/:param1/product-orders': 'Client order route lacks authentication; empty stub.',
  'GET /clients/:param1/wearables': 'Protected wearable route lacks authentication; current projection is held/empty.',
  'GET /clients/:param1/wearables/garmin/cycle': 'Protected cycle route lacks authentication; current cached measurements are suppressed.',
  'GET /clients/:param1/wearables/sync-status': 'Protected status route lacks authentication; current statuses do not establish data access.',
  'GET /panels': 'Global list returns both synthetic athletes without a verified actor.',
  'GET /panels/:param1': 'Global detail alias bypasses actor authentication.',
  'GET /partners/:param1/clients': 'Explicit interim 403 roster lockdown conflicts with generic 401 fixture.',
  'GET /partners/:param1/clients/:param3/care-plans': 'Partner plan route lacks authentication; empty stub.',
  'GET /partners/:param1/clients/:param3/panels': 'Path partner ID impersonates a grantee; consent lookup is not authentication.',
  'GET /partners/:param1/clients/:param3/product-orders': 'Partner order route lacks authentication; empty stub.',
  'GET /partners/:param1/coach-workspace': 'Supplied partner ID yields workspace projection without verified actor.',
  'GET /partners/:param1/metrics': 'Supplied partner ID yields counts without verified actor.',
  'GET /partners/:param1/panels/:param3': 'Partner/global detail alias checks path-ID consent without verified actor.',
  'GET /users': 'Explicit interim 403 enumeration lockdown conflicts with generic 401 fixture.',
  'GET /users/by-email': 'Explicit interim 403 lookup lockdown conflicts with generic 401 fixture.',
  'POST /clients/:param1/ai/qa': 'Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial.',
  'POST /clients/:param1/ai/recommendations': 'Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial.',
  'POST /clients/:param1/ai/summary': 'Unauthorized request reaches SDK stub; its exception causes 500, not authentication denial.',
  'POST /clients/:param1/panels': 'Unauthorized order request changes synthetic persisted state.',
  'POST /clients/:param1/wearables/garmin/oauth/complete': 'Uniform held Garmin 503 precedes work; generic 401 fixture is incompatible.',
  'POST /clients/:param1/wearables/garmin/oauth/start': 'Uniform held Garmin 503 precedes work; generic 401 fixture is incompatible.',
  'POST /integrations/:param1/reconcile': 'Missing vendor secret is accepted; body validation returns 400 after the auth gap.',
};
const interim403 = new Set(['GET /users', 'GET /users/by-email', 'GET /partners/:param1/clients']);
const held503 = new Set(['POST /clients/:param1/wearables/garmin/oauth/start', 'POST /clients/:param1/wearables/garmin/oauth/complete']);
const failures = [];
for (const row of matrix.filter((entry) => entry.execution === 'local-regression')) {
  const route = row.endpoint.method + ' ' + row.endpoint.pattern;
  assert.ok(routes[route], 'Unreviewed route needs a new classification: ' + route);
  seedSynthetic({ configuredAi: true });
  const before = snapshotState();
  const response = await probe(row.endpoint.method, row.endpoint.path,
    row.endpoint.method === 'GET' ? undefined : { question: 'Synthetic question', metrics: { clientId: 'athlete-b' } },
    row.scenario.id === 'forged' ? { authorization: 'Bearer qa-forged-token' } : {});
  const effects = { stateChanged: snapshotState() !== before, sdkCalls: vendorCalls.length, networkAttempts: networkAttempts.length,
    credentialFields: forbiddenFields(response.body).length,
    privateMarkerSentinel: /qa_allowed|qa_private/.test(JSON.stringify(response.body)) };
  assert.equal(effects.networkAttempts, 0);
  assert.ok(!row.scenario.expectedStatuses.includes(response.status), 'Previously failing row changed; independently review before updating classification.');
  const category = interim403.has(route) || held503.has(route) ? 'C' : 'A';
  if (category === 'C') {
    assert.ok(row.interimPolicy, 'A fixture correction must have an explicit endpoint contract.');
    assert.equal(response.status, interim403.has(route) ? 403 : 503);
    assert.deepEqual(effects, { stateChanged: false, sdkCalls: 0, networkAttempts: 0, credentialFields: 0, privateMarkerSentinel: false });
    assertInterimDenied(response, row.interimPolicy, before);
    await assertInterimCapabilityHeld(row, row.scenario.id === 'forged' ? { authorization: 'Bearer qa-forged-token' } : {}, before);
    assert.equal(row.futureEnabledPolicy.execution, 'blocked');
    assert.deepEqual(row.futureEnabledPolicy.expectedStatuses, [401]);
  } else {
    assert.equal(row.interimPolicy, undefined, 'An A failure cannot become an interim exception.');
  }
  let tickets = category === 'C' ? ['QA-02', 'TL-02'] : ['CORE-05', 'CORE-06'];
  if (route.includes('/ai/')) tickets.push('CORE-12', 'CORE-03');
  if (route === 'POST /clients/:param1/panels') tickets.push('LAB-06');
  if (route.includes('/integrations/')) tickets.push('LAB-04');
  if (route.startsWith('GET /partners/') && route.includes('/panels')) tickets.push('COACH-04');
  failures.push({ id: row.id + ' denies before data or vendor work [CORE-06]', route, scenario: row.scenario.id,
    expectedStatuses: category === 'C' ? [row.interimPolicy.status] : row.scenario.expectedStatuses,
    futureEnabledStatuses: category === 'C' ? row.futureEnabledPolicy.expectedStatuses : undefined,
    observedStatus: response.status, category, tickets,
    owner: category === 'C' ? 'QA (TL contract review)' : 'CORE (TL wiring; domain integration as listed)',
    reason: routes[route], effects, status: category === 'C' ? 'RESOLVED_FIXTURE' : 'OPEN', waived: false });
}
seedSynthetic();
db.upsertConsent({ clientId: 'athlete-a', partnerId: 'coach-a', revokedAt: '2026-01-02T00:00:00.000Z' });
const alternateUrls = [];
for (const url of ['/clients/athlete-a/panels', '/clients/athlete-a/panels/panel-a', '/panels/panel-a', '/panels?clientId=athlete-a']) {
  const response = await probe('GET', url);
  alternateUrls.push({ url, status: response.status, privateMarkerSentinel: /qa_allowed|qa_private/.test(JSON.stringify(response.body)) });
}
failures.push({ id: 'revoked grant cannot be bypassed by an anonymous client/global result URL [CORE-06/COACH-04]',
  category: 'A', owner: 'CORE + COACH; TL route integration', tickets: ['CORE-05', 'CORE-06', 'COACH-04'],
  expectedStatuses: [401], observedStatus: alternateUrls[0].status, reason: 'Revoked consent is bypassed by alternate unauthenticated client/global URLs.',
  alternateUrls, status: 'OPEN', waived: false });
const counts = Object.fromEntries(['A', 'B', 'C'].map((category) => [category, failures.filter((row) => row.category === category).length]));
assert.deepEqual(counts, { A: 45, B: 0, C: 10 });
assert.equal(new Set(failures.map((row) => row.id)).size, 55);
const report = { generatedAt: new Date().toISOString(), inspectedCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  runtimeChanged: false, execution: 'isolated QA router harness; synthetic store and SDK; network blocked',
  counts, originalClassifiedAssertions: failures.length, totalFailures: failures.filter(row => row.status === 'OPEN').length,
  resolvedFixtureAssertions: failures.filter(row => row.status === 'RESOLVED_FIXTURE').length,
  blockedMatrixCases: 300, securityGate: 'NOT_PASSED', waivers: [], failures };
const output = process.argv[2];
assert.ok(output, 'Supply an output JSON path.');
fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ counts, totalFailures: report.totalFailures, resolvedFixtureAssertions: report.resolvedFixtureAssertions, securityGate: report.securityGate, output }));
