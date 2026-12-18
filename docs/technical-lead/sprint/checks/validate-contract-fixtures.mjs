// Specification checks only: this does not execute the application's authorization policy.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = name => JSON.parse(fs.readFileSync(new URL('../' + name, import.meta.url)));
const review = read('contract-review-cases.json');
const original = read('contract-fixtures.json');
const all = [...original.policyCases, ...original.transitionCases, ...review.cases];
const entries = value => Array.isArray(value) ? value : Object.values(value);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

export function materialize(test, setups = review.setups) {
  assert.ok(setups[test.setupRef], `${test.id}: unknown setup`);
  const state = structuredClone(setups[test.setupRef]);
  let request = structuredClone(test.request ?? test.input?.request ?? state.defaultRequest);
  for (const edit of test.setupEdits ?? []) {
    if (edit.op === 'replaceRequestResource') {
      delete request.resourceRef;
      request.resource = structuredClone(edit.resource);
    } else if (edit.op === 'replaceCollection') {
      assert.ok(has(state, edit.collection), `${test.id}: unknown collection`);
      assert.ok(Array.isArray(edit.records), `${test.id}: replacement must be explicit records`);
      state[edit.collection] = structuredClone(edit.records);
    } else if (edit.op === 'patchRecord') {
      assert.ok(has(state, edit.collection), `${test.id}: unknown patch collection`);
      const matches = entries(state[edit.collection]).filter(record => record[edit.idField] === edit.id);
      assert.equal(matches.length, 1, `${test.id}: patch must select exactly one record`);
      Object.assign(matches[0], structuredClone(edit.changes));
      if (edit.removeFields?.length) {
        assert.equal(test.malformedFixture, true, `${test.id}: removal needs negative-fixture label`);
        assert.ok(test.expected);
        for (const field of edit.removeFields) {
          assert.ok(has(matches[0], field), `${test.id}: missing removal field`);
          delete matches[0][field];
        }
      }
    } else assert.fail(`${test.id}: unknown setup edit`);
  }
  if (request?.actorRef) assert.ok(state.actors[request.actorRef], `${test.id}: actor reference`);
  if (request?.sessionRef) assert.ok(state.sessions[request.sessionRef], `${test.id}: session reference`);
  if (request?.resourceRef) assert.ok(state.resources[request.resourceRef], `${test.id}: resource reference`);
  return { state, request };
}

assert.equal(review.contractVersion, '1.0.0');
assert.equal(original.contractVersion, review.contractVersion);
assert.equal(original.status, 'FROZEN');
assert.equal(review.status, 'FROZEN');
assert.equal(new Set(all.map(test => test.id)).size, all.length);
for (const test of all) {
  const { state } = materialize(test);
  if (!test.malformedFixture) for (const grant of state.grants) {
    for (const key of ['grantId', 'clientId', 'granteeSubjectId', 'scope', 'selector', 'actions', 'approvedBy', 'approvedAt', 'validFrom', 'expiresAt', 'revision', 'revokedAt'])
      assert.ok(has(grant, key), `${test.id}: missing grant ${key}`);
    assert.notEqual(Boolean(grant.relationshipId), Boolean(grant.assignmentId), `${test.id}: exactly one binding`);
    assert.equal(grant.selector.kind, grant.scope, `${test.id}: selector discriminant`);
  }
}
for (const [name, state] of Object.entries(review.setups)) {
  for (const group of state.reservationGroups ?? []) {
    assert.ok(['reserved', 'consumed', 'released'].includes(group.status), name);
    assert.ok(['clear', 'reconciliation_required'].includes(group.resolution), name);
    assert.equal(new Set(group.legs.map(leg => leg.entitlementId)).size, group.legs.length, name);
    assert.equal(new Set(group.legs.map(leg => leg.legId)).size, group.legs.length, name);
    assert.equal(group.legs.reduce((sum, leg) => sum + leg.quantity, 0), group.requiredQuantity, name);
    for (const leg of group.legs) {
      const allocation = state.entitlements.find(item => item.entitlementId === leg.entitlementId);
      assert.ok(allocation, name);
      for (const key of ['environment', 'clientId', 'benefitCode']) assert.equal(allocation[key], group[key], `${name}: group ${key}`);
    }
  }
  for (const allocation of state.entitlements ?? []) {
    assert.ok(allocation.reservedQuantity + allocation.consumedQuantity <= allocation.quantity, name);
    const receipt = state.verifiedEvidence.find(item => item.evidenceId === allocation.source.evidenceId);
    assert.ok(receipt, name);
    assert.equal(receipt.verificationScope, 'synthetic', name);
    for (const key of ['clientId', 'benefitCode', 'quantity', 'environment']) assert.equal(receipt[key], allocation[key], `${name}: allocation receipt ${key}`);
  }
  for (const slot of state.slots ?? []) for (const key of ['scheduleVersionId', 'scheduleVersion', 'offeringRef', 'availabilityRef', 'termsRef', 'bufferBeforeMinutes', 'bufferAfterMinutes']) assert.ok(has(slot, key), `${name}: slot ${key}`);
  for (const wearable of state.wearableRecords ?? []) {
    assert.equal(wearable.manual, wearable.provenance.kind === 'manual');
    assert.equal(wearable.provenance.containsSynthetic, wearable.provenance.kind === 'synthetic');
    assert.ok(has(wearable, 'sourceRevision'));
  }
}
const byId = Object.fromEntries(review.cases.map(test => [test.id, test]));
const stale = materialize(byId['stale-plan-content-response']);
assert.notEqual(stale.request.contentVersionId, stale.state.resources['plan-a'].contentVersionId);
assert.equal(stale.request.expectedRevision, stale.state.resources['plan-a'].revision);
assert.equal(byId['stale-plan-content-response'].positiveControl.request.contentVersionId, stale.state.resources['plan-a'].contentVersionId);
const mental = materialize(byId['mental-grant-complete-positive']);
assert.equal(mental.state.grants[0].scope, 'mental');
assert.deepEqual(mental.state.grants[0].selector.resourceIds, [mental.request.resource.id]);
assert.equal(mental.state.grants[0].expiresAt, review.setups.base.grants[0].expiresAt);
const noExpiry = materialize(byId['grant-omitted-expiresAt']);
assert.equal(has(noExpiry.state.grants[0], 'expiresAt'), false);
assert.ok(has(review.setups.base.grants[0], 'expiresAt'), 'materialization must not mutate shared state');
// Mutation probes: normalizer rejects missing/ambiguous targets and unlabelled removals.
const sample = { id: 'probe', setupRef: 'base', expected: { authorization: 'deny' } };
const edit = { op: 'patchRecord', collection: 'grants', idField: 'grantId', id: 'missing', changes: {} };
assert.throws(() => materialize({ ...sample, setupEdits: [edit] }));
assert.throws(() => materialize({ ...sample, setupEdits: [{ ...edit, id: 'grant-a-coach', removeFields: ['expiresAt'] }] }));
assert.throws(() => materialize({ ...sample, setupEdits: [{ ...edit, id: 'grant-a-coach' }] }, { base: { ...review.setups.base, grants: [review.setups.base.grants[0], review.setups.base.grants[0]] } }));
const patched = materialize({ ...sample, setupEdits: [{ ...edit, id: 'grant-a-coach', changes: { selector: { kind: 'mental' } } }] });
assert.deepEqual(patched.state.grants[0].selector, { kind: 'mental' }, 'selectors replace; they never deep merge');
assert.equal(patched.state.grants[0].approvedBy, 'subject-athlete-a');
console.log(JSON.stringify({ version: review.contractVersion, uniqueCases: all.length, supplemental: review.cases.length, historicalIntentSummaries: original.transitionCases.length, normalizerChecks: 'PASS', applicationPolicyExecution: 'NOT_RUN', freeze: 'FROZEN_SPECIFICATION_ONLY' }));
