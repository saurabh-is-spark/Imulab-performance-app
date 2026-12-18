import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { networkAttempts } from './offline-review-guard.mjs';

const candidate = process.argv[4] ?? '14f5c87e15ce87b1e374425cb25f791c37617cfb';
assert.ok(['14f5c87e15ce87b1e374425cb25f791c37617cfb', '001bf2766cc6505e8a1db5b09f7048d5aa3be38a'].includes(candidate));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const archive = fs.realpathSync(process.argv[2]);
const output = path.resolve(process.argv[3]);
assert.ok(archive.startsWith(`/private/tmp/imulab-qa-e1-${candidate.slice(0, 7)}.`));
assert.equal(fs.existsSync(path.join(archive, '.git')), false);
const trackedPaths = [
  'imulab-backend/test/core/platform-e1', 'tests/security/platform-e1/protocol.json',
  'docs/technical-lead/sprint/TL-02_PLATFORM_BINDING.md',
  'docs/technical-lead/sprint/CONTRACTS.md', 'docs/technical-lead/sprint/TL-02_FINAL_SEMANTICS.md',
];
const files = execFileSync('git', ['ls-tree', '-r', candidate, '--', ...trackedPaths], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const hash = (bytes, algorithm = 'sha256') => createHash(algorithm).update(bytes).digest('hex');
function verifyArchive() {
  for (const entry of files) {
    const [metadata, file] = entry.split('\t');
    const bytes = fs.readFileSync(path.join(archive, file));
    assert.equal(hash(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes]), 'sha1'), metadata.split(' ')[2]);
  }
}
verifyArchive();
const load = (file) => import(pathToFileURL(path.join(archive, 'imulab-backend/test/core/platform-e1', file)).href);
const { runE1Probe } = await load('probe.mjs');
const { syntheticFixture } = await load('fixture.mjs');
const results = [];
const marker = 'QA_SYNTHETIC_PRIVATE_MARKER_NOT_A_REAL_CREDENTIAL';
const json = (status, body) => new Response(JSON.stringify(body), { status });

function safeReport(report, fixture) {
  const serialized = JSON.stringify(report);
  assert.equal([...fixture.secrets, marker, 'a@example.invalid', 'b@example.invalid'].some((secret) => serialized.includes(secret)), false, 'Evidence contains synthetic private input');
  assert.equal(report.managedCalls, 0);
  assert.equal(report.applicationStatus, null);
  assert.equal(report.applicationChanges, null);
  assert.equal(report.originalSessionStart, 'BLOCKED_UNPROVEN_SUPPORTED_SOURCE');
  assert.equal(report.transactionCurrentAuthority, 'BLOCKED_NO_APP_ADAPTER');
  assert.equal(report.core05Accepted, false);
}

async function probe(id, work) {
  const observations = {};
  const entry = { id, observations };
  try { await work(observations); entry.status = 'PASS'; }
  catch (error) {
    entry.status = 'NEEDS_FIX';
    entry.failure = error instanceof assert.AssertionError ? error.message.split('\n')[0] : 'Unexpected local probe error; raw detail omitted';
  }
  results.push(entry);
  console.log(JSON.stringify(entry));
}

await probe('QA-E1-CONTROLS-AND-REDACTION', async (observations) => {
  observations.modes = [];
  for (const mode of ['observe', 'logout-local', 'logout-global']) {
    const fixture = syntheticFixture(mode);
    const report = await runE1Probe(fixture);
    assert.equal(report.status, 'OBSERVED_NOT_ACCEPTED');
    assert.equal(fixture.residual(), 0);
    safeReport(report, fixture);
    observations.modes.push({ mode, status: report.status, transportCalls: report.transportCalls, syntheticResidual: fixture.residual() });
  }
});

await probe('QA-E1-EVERY-PREFLIGHT-GATE', async (observations) => {
  observations.blockedGates = [];
  const referenceFixture = syntheticFixture();
  for (const gate of Object.keys(referenceFixture.config.preflight)) {
    for (const value of [false, undefined, 'true']) {
      const fixture = syntheticFixture();
      fixture.config.preflight[gate] = value;
      fixture.bindings.resolve = async () => assert.fail('No resolution before preflight');
      const report = await runE1Probe(fixture);
      assert.equal(report.reason, 'PROTECTED_CONFIGURATION_REQUIRED');
      assert.equal(fixture.calls(), 0);
      safeReport(report, fixture);
    }
    observations.blockedGates.push(gate);
  }
});

await probe('QA-E1-FIXED-ORIGIN-AND-SECRET-ERRORS', async (observations) => {
  for (const authOrigin of ['https://synthetice1.supabase.co.attacker.invalid', 'https://synthetice1.supabase.co@attacker.invalid', 'https://synthetice1.supabase.co:443', 'https://synthetice1.supabase.co/auth/v1']) {
    const fixture = syntheticFixture();
    fixture.config.authOrigin = authOrigin;
    fixture.bindings.resolve = async () => assert.fail('No resolution for another origin');
    assert.equal((await runE1Probe(fixture)).transportCalls, 0);
  }
  const fixture = syntheticFixture();
  fixture.bindings.resolve = async () => { throw new Error(marker); };
  const report = await runE1Probe(fixture);
  assert.equal(report.reason, 'DEPENDENCY_UNAVAILABLE');
  assert.equal(fixture.calls(), 0);
  safeReport(report, fixture);
  observations.originVariantsBlocked = 4;
  observations.resolverErrorRedacted = true;
});

await probe('QA-E1-IDENTITY-ISOLATION', async (observations) => {
  for (const sharedField of ['email', 'expectedSub']) {
    const fixture = syntheticFixture();
    const resolve = fixture.bindings.resolve;
    const identityA = await resolve(fixture.config.identityARef);
    fixture.bindings.resolve = async (reference) => {
      const value = await resolve(reference);
      return reference === fixture.config.identityBRef ? { ...value, [sharedField]: identityA[sharedField] } : value;
    };
    const report = await runE1Probe(fixture);
    assert.equal(report.reason, 'FIXTURE_ISOLATION_REQUIRED');
    assert.equal(report.transportCalls, 0);
    safeReport(report, fixture);
  }
  observations.conflictingEmailAndSubjectBlocked = true;
});

await probe('QA-E1-SOURCE-COMMIT-TYPE-LEAK', async (observations) => {
  const fixture = syntheticFixture();
  fixture.config.sourceCommit = { toString: () => candidate, toJSON: () => marker };
  const report = await runE1Probe(fixture);
  observations.status = report.status;
  observations.transportCalls = report.transportCalls;
  observations.syntheticPrivateValueDisclosed = JSON.stringify(report).includes(marker);
  observations.scope = 'Programmatic config object; not a remotely exploitable JSON-only input or real credential';
  assert.equal(observations.syntheticPrivateValueDisclosed, false, 'Coercible sourceCommit object leaks its private JSON representation');
  assert.equal(report.transportCalls, 0, 'Non-string sourceCommit must fail before binding resolution');
});

await probe('QA-E1-UNEXPECTED-REFRESH-MUTATION', async (observations) => {
  const fixture = syntheticFixture('logout-local');
  const originalTransport = fixture.transport;
  let refreshAttempts = 0;
  fixture.transport = async (url, options) => {
    if (url.endsWith('/token?grant_type=refresh_token') && ++refreshAttempts === 2) {
      const identity = await fixture.bindings.resolve(fixture.config.identityARef);
      return originalTransport(`${fixture.issuer}/token?grant_type=password`, { ...options, body: JSON.stringify({ email: identity.email, password: identity.password }) });
    }
    return originalTransport(url, options);
  };
  const report = await runE1Probe(fixture);
  safeReport(report, fixture);
  observations.status = report.status;
  observations.reason = report.reason;
  observations.cleanup = report.cleanup.status;
  observations.syntheticResidual = fixture.residual();
  observations.scope = 'In-memory provider deliberately issues an unexpected new session on the negative refresh probe';
  assert.equal(report.reason, 'EXPECTED_REVOCATION_NOT_OBSERVED');
  assert.equal(fixture.residual(), 1);
  assert.equal(report.cleanup.status, 'OPERATOR_RECONCILIATION_REQUIRED', 'Successful unexpected refresh leaves an untracked session but cleanup claims acknowledgement');
});

await probe('QA-E1-CLEANUP-INVALID-TOKEN-IS-NOT-REVOCATION', async (observations) => {
  const fixture = syntheticFixture('observe');
  const originalTransport = fixture.transport;
  let cleanupStarted = false;
  fixture.transport = async (url, options) => {
    if (url.includes('/logout?')) cleanupStarted = true;
    if (cleanupStarted) return json(401, { code: 'bad_jwt', message: marker });
    return originalTransport(url, options);
  };
  const report = await runE1Probe(fixture);
  safeReport(report, fixture);
  observations.status = report.status;
  observations.cleanup = report.cleanup.status;
  observations.syntheticResidual = fixture.residual();
  observations.scope = 'Provider rejects cleanup bearer authentication without deleting synthetic sessions';
  assert.equal(fixture.residual(), 3);
  assert.equal(report.cleanup.status, 'OPERATOR_RECONCILIATION_REQUIRED', 'Invalid bearer responses do not acknowledge session termination');
  assert.equal(report.status, 'BLOCKED');
});

await probe('QA-E1-UNCERTAIN-CLEANUP-AND-BOUNDS', async (observations) => {
  const fixture = syntheticFixture('observe', ({ url }) => url.includes('/logout?') ? json(503, { message: marker }) : undefined);
  const report = await runE1Probe(fixture);
  assert.equal(report.status, 'BLOCKED');
  assert.equal(report.reason, 'CLEANUP_UNCERTAIN');
  assert.equal(report.cleanup.status, 'OPERATOR_RECONCILIATION_REQUIRED');
  assert.ok(report.transportCalls <= 32);
  safeReport(report, fixture);
  observations.uncertaintyBlocks = true;
  observations.transportCalls = report.transportCalls;
});

verifyArchive();
assert.equal(networkAttempts.length, 0);
const report = {
  candidate, generatedAt: new Date().toISOString(), evidenceClass: 'local_injected', node: process.version,
  status: results.every((entry) => entry.status === 'PASS') ? 'OFFLINE_CHECKS_PASS_NOT_MANAGED_RELEASE' : 'NEEDS_FIX_BEFORE_MANAGED_RELEASE',
  results, counts: { probes: results.length, pass: results.filter((entry) => entry.status === 'PASS').length, needsFix: results.filter((entry) => entry.status === 'NEEDS_FIX').length },
  sourceIntegrity: { verifiedFiles: files.length, unchangedBeforeAndAfter: true },
  qaSourceSha256: Object.fromEntries(['review-14f5c87.mjs', 'offline-review-guard.mjs'].map((file) => [file, hash(fs.readFileSync(new URL(file, import.meta.url)))])),
  managedCalls: 0, networkAttempts: networkAttempts.length, persistentFixturesCreated: 0,
  limits: ['No managed provider behavior claimed', 'No P0/P1 exploit established by these offline counterexamples', 'Programmatic config coercion and injected provider outcomes are synthetic', 'Original-session-start and transaction-current authority remain BLOCKED', 'Canonical QA counts and all release holds unchanged'],
};
fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ status: report.status, counts: report.counts, output }));
process.exitCode = results.every((entry) => entry.status === 'PASS') ? 0 : 1;
