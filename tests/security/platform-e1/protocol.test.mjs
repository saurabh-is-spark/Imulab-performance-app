import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const protocol = JSON.parse(readFileSync(new URL('./protocol.json', import.meta.url), 'utf8'));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const byId = (id) => protocol.cases.find((entry) => entry.id === id);

test('E1 protocol pins the unchanged frozen contract bytes at both source revisions', () => {
  for (const commit of [protocol.reviewSourceCommit, protocol.frozenSourceCommit]) {
    assert.match(commit, /^[a-f0-9]{40}$/);
    for (const [file, expected] of Object.entries(protocol.sourceHashes)) {
      const source = execFileSync('git', ['show', `${commit}:${file}`], { cwd: root });
      assert.equal(createHash('sha256').update(source).digest('hex'), expected);
    }
  }
});

test('E1 protocol is an unexecuted specification, never managed or runtime evidence', () => {
  assert.deepEqual(protocol.execution, { status: 'AWAITING_MANAGED_EVIDENCE', managedCalls: 0, results: [] });
  assert.equal(protocol.limits.receiptIsTransactionCurrentAuthority, false);
  assert.equal(protocol.limits.immutableProviderSessionStart, 'UNPROVEN_SUPPORTED_SOURCE');
  for (const field of ['protocolChecksAreRuntimeProof', 'fixtureResultsAreManagedProof', 'core05Accepted', 'qa02Accepted']) {
    assert.equal(protocol.limits[field], false);
  }
  assert.equal(protocol.limits.providerSelection, 'NOT_DECIDED');
});

test('E1 groups retain positive controls, explicit variants and evidence requirements', () => {
  assert.deepEqual(protocol.cases.map((entry) => entry.id), Array.from({ length: 9 }, (_, index) => `E1-${String(index + 1).padStart(2, '0')}`));
  for (const entry of protocol.cases) {
    assert.ok(entry.positiveControl.length > 40);
    assert.ok(entry.variants.length >= 3);
    assert.ok(entry.required.length >= 4);
  }
  assert.equal(protocol.safetyGates.length, 8);
  assert.equal(protocol.commonEvidence.length, 7);
});

test('E1 exact time boundaries are retained without treating refresh as activity', () => {
  assert.equal(byId('E1-03').absoluteMs, 12 * 60 * 60 * 1000);
  assert.equal(byId('E1-03').idleMs, 30 * 60 * 1000);
  assert.deepEqual(byId('E1-03').offsetsMs, [-1, 0, 1]);
  assert.ok(byId('E1-03').required.some((text) => text.includes('equality denies')));
  assert.ok(byId('E1-02').required.some((text) => text.includes('late activation cannot revive')));
});

test('E1 provider receipt race stays distinct from the two frozen app-revoke orderings', () => {
  assert.deepEqual(byId('E1-06').schedule, ['online_verified', 'pause_before_sql_begin', 'provider_only_logout_acknowledged', 'independent_getUser_original_token_denied', 'resume_sql_admission_or_publication']);
  assert.equal(byId('E1-06').counterexampleReceiptBudgetMs, 5000);
  assert.deepEqual(byId('E1-07').pairedSchedules, [
    { events: ['initial_allow', 'app_revoke_commit', 'admission_attempt'], newEffectAdmission: 'DENY', networkEffect: 'NONE' },
    { events: ['admission_commit', 'app_revoke_commit', 'network_send_attempt'], newEffectAdmission: 'DENY', networkEffect: 'ALREADY_ADMITTED_MAY_REACH_VENDOR' },
  ]);
});
