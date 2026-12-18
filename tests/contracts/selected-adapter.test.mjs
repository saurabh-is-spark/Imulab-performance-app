import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { adapterOperations, createUnboundSelectedAdapter, freezeCommit, preparationInventory, prepareFrozenSpecifications, verifyFrozenPackage } from '../security/selected-adapter.mjs';
import { matrix } from '../security/fixtures/access-matrix.mjs';
import { networkAttempts } from '../security/network-guard.mjs';

const root = new URL('../../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root));
const original = JSON.parse(read('docs/technical-lead/sprint/contract-fixtures.json'));
const review = JSON.parse(read('docs/technical-lead/sprint/contract-review-cases.json'));
const canonical = [...original.policyCases, ...original.transitionCases, ...review.cases];
const requirements = JSON.parse(read('tests/security/fixtures/selected-adapter-requirements.json'));

test('selected adapter preparation verifies the immutable frozen package before normalization', () => {
  const manifest = verifyFrozenPackage();
  assert.equal(manifest.artifacts.length, 7);
  assert.equal(manifest.fixtures.uniqueSpecifications, 117);
  assert.equal(freezeCommit, '8b85aeac9c4516fd1c5d944c69f2667056fc67fb');
  for (const target of ['docs/technical-lead/sprint/contract-freeze.json', ...manifest.artifacts.map((artifact) => artifact.path)]) {
    assert.throws(() => verifyFrozenPackage((file) => file === target ? Buffer.concat([read(file), Buffer.from('\n')]) : read(file)), /Frozen manifest changed|Frozen artifact changed/);
  }
});

test('all 117 specifications retain exact expectations, edits, controls and schedules while blocked', async () => {
  const prepared = await prepareFrozenSpecifications();
  assert.equal(prepared.length, 117);
  for (const [index, fixture] of prepared.entries()) {
    assert.deepEqual(fixture.canonicalSpecification, canonical[index]);
    assert.equal(fixture.caseId, canonical[index].id);
    assert.equal(fixture.schemaVersion, 'fixture-input-v1');
    assert.equal(fixture.execution, 'BLOCKED_DRIVER_BINDING');
    assert.equal(fixture.proofScope, 'SPECIFICATION_ONLY');
    assert.equal(fixture.resetInputSpecification.caseId, fixture.caseId);
    assert.equal(fixture.resetInputSpecification.clock.now, fixture.resetInputSpecification.setup.now);
    assert.ok(fixture.bindingRequirements.some((requirement) => requirement.includes('real authorized positive controls')));
  }
});

test('normalization has per-case fresh state without upgrading historical identity labels', async () => {
  const prepared = await prepareFrozenSpecifications();
  const allowed = prepared.find((fixture) => fixture.caseId === 'authorized-exact-observation');
  const expired = prepared.find((fixture) => fixture.caseId === 'session-expired');
  const allowedState = allowed.resetInputSpecification.setup;
  const expiredState = expired.resetInputSpecification.setup;
  assert.equal(allowedState.sessions['coach-a'].authority, 'fixture-identity');
  assert.equal(allowedState.sessions['coach-a'].audience, 'fixture-api');
  assert.equal(allowedState.sessions['coach-a'].verificationFixture, 'valid');
  assert.equal(expiredState.sessions['coach-a'].verificationFixture, 'expired');
  allowedState.grants.length = 0;
  allowedState.sessions['coach-a'].verificationFixture = 'qa-mutation-probe';
  assert.equal(expiredState.grants.length, 1);
  const fresh = (await prepareFrozenSpecifications()).find((fixture) => fixture.caseId === allowed.caseId);
  assert.equal(fresh.resetInputSpecification.setup.grants.length, 1);
  assert.equal(fresh.resetInputSpecification.setup.sessions['coach-a'].verificationFixture, 'valid');
  assert.equal(allowed.requestSpecification.credential, undefined);
  assert.equal(allowed.requestSpecification.actor, undefined);
});

test('selected requirement catalogue names the frozen interface and distinguishes local and managed proof', () => {
  assert.equal(requirements.contractVersion, '1.0.0');
  assert.equal(requirements.syntheticOnly, true);
  assert.equal(requirements.execution, 'BLOCKED_IMPLEMENTATION_ACCEPTANCE');
  assert.deepEqual(Object.keys(requirements.interface), adapterOperations);
  assert.deepEqual(requirements.interface.reset, ['caseId', 'setup', 'clock']);
  assert.deepEqual(requirements.interface.issueCredential, ['sessionRef', 'variant']);
  assert.deepEqual(requirements.interface.request, ['credential', 'method', 'path', 'body', 'requestId']);
  assert.equal(requirements.cases.length, 14);
  assert.equal(new Set(requirements.cases.map((fixture) => fixture.id)).size, 14);
  for (const fixture of requirements.cases) {
    assert.ok(fixture.setupRequired && fixture.proofRequired && Object.keys(fixture.expected).length);
    assert.ok(fixture.canonicalCaseRefs.every((caseId) => canonical.some((source) => source.id === caseId)));
  }
  assert.match(requirements.positiveControlPolicy, /Before every denial group/);
  assert.deepEqual(requirements.cases.find((fixture) => fixture.id === 'selected-managed-provider-proof').expected, {
    localSignedJwtProvesManagedIntegration: false,
    providerDoubleProvesManagedIntegration: false,
    fixtureSuccessProvesSecurity: false,
  });
});

test('selected admission schedules preserve both distinct revoke orderings', async () => {
  const prepared = await prepareFrozenSpecifications();
  const before = prepared.find((fixture) => fixture.caseId === 'dispatch-revoke-between-read-and-admission').canonicalSpecification;
  const after = prepared.find((fixture) => fixture.caseId === 'dispatch-revoke-between-admission-and-send').canonicalSpecification;
  assert.equal(before.expected.dispatchStartedCommits, 0);
  assert.equal(before.expected.vendorCalls, 0);
  assert.equal(after.expected.dispatchStartedCommits, 1);
  assert.equal(after.expected.networkSendAfterRevokePermittedForAdmittedEffect, true);
  assert.equal(after.expected.additionalAdmissions, 0);
  assert.equal(after.expected.publishedHealthResponses, 0);
  assert.notDeepEqual(before.schedule, after.schedule);
});

test('every unbound adapter operation rejects without accepting a fake driver or disclosing credentials', async () => {
  const before = networkAttempts.length;
  let calls = 0;
  const adapter = createUnboundSelectedAdapter({ verified: true, request() { calls += 1; } });
  assert.deepEqual(Object.keys(adapter), adapterOperations);
  assert.equal(Object.isFrozen(adapter), true);
  for (const operation of adapterOperations) {
    await assert.rejects(adapter[operation]({ credential: 'qa-secret-sentinel', actor: { verified: true }, setupEdits: [] }), (error) => {
      assert.equal(error.code, 'QA_ADAPTER_UNBOUND');
      assert.equal(error.operation, operation);
      assert.ok(!String(error).includes('qa-secret-sentinel'));
      assert.ok(!JSON.stringify(error).includes('qa-secret-sentinel'));
      return true;
    });
  }
  assert.equal(calls, 0);
  assert.equal(networkAttempts.length, before);
});

test('preparation inventory is safe metadata and leaves A45, C10 and all 300 blocked matrix cases intact', async () => {
  const inventory = await preparationInventory();
  const classification = JSON.parse(read('docs/technical-lead/sprint/evidence/qa02c-symphony-integration/security-classification.json'));
  const routed = matrix.filter((fixture) => fixture.execution === 'local-regression');
  for (const fixture of routed) {
    const assertion = classification.failures.find((entry) => entry.id === fixture.id + ' denies before data or vendor work [CORE-06]');
    assert.ok(assertion);
    if (assertion.category === 'A') {
      assert.equal(fixture.interimPolicy, undefined);
      assert.deepEqual(fixture.scenario.expectedStatuses, [401]);
    } else {
      assert.equal(fixture.interimPolicy.status, assertion.observedStatus);
      assert.equal(fixture.futureEnabledPolicy.execution, 'blocked');
      assert.deepEqual(fixture.futureEnabledPolicy.expectedStatuses, [401]);
    }
  }
  assert.equal(inventory.preparedSpecifications.length, 117);
  assert.equal(inventory.selectedRequirements.length, 14);
  assert.equal(inventory.adapterBound, false);
  assert.equal(inventory.applicationRequestsExecuted, 0);
  assert.equal(inventory.credentialsIssued, 0);
  assert.equal(inventory.sqlConnectionsOpened, 0);
  assert.equal(inventory.managedProviderProof, 'NOT_RUN');
  assert.equal(inventory.postgresProof, 'NOT_RUN');
  assert.equal(inventory.qa02, 'NOT_PASSED');
  assert.ok(inventory.preparedSpecifications.every((fixture) => Object.keys(fixture).sort().join(',') === 'caseId,execution'));
  assert.equal(routed.length, 54);
  assert.equal(routed.filter((fixture) => fixture.interimPolicy).length, 10);
  assert.equal(matrix.filter((fixture) => fixture.execution !== 'local-regression').length, 300);
});

test('preparation CLI exits blocked rather than reporting scaffold success as integration acceptance', () => {
  const result = spawnSync(process.execPath, ['--import', './tests/security/network-guard.mjs', 'ops/qa/prepare-selected-adapter.mjs'], { cwd: root, encoding: 'utf8', timeout: 10000 });
  assert.equal(result.status, 2, result.stderr);
  const [normalizerLine, ...reportLines] = result.stdout.trim().split('\n');
  assert.equal(JSON.parse(normalizerLine).applicationPolicyExecution, 'NOT_RUN');
  const report = JSON.parse(reportLines.join('\n'));
  assert.match(report.testedHead, /^[a-f0-9]{40}$/);
  assert.equal(report.execution, 'BLOCKED_DRIVER_BINDING');
  assert.deepEqual(report.matrix, { total: 354, runnable: 54, blocked: 300 });
  assert.equal(report.adapterBound, false);
});
