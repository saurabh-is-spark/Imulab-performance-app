import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

export const freezeCommit = '8b85aeac9c4516fd1c5d944c69f2667056fc67fb';
export const noticeCommit = 'ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d';
export const adapterOperations = Object.freeze(['reset', 'issueCredential', 'request', 'barrier', 'release', 'inspect', 'dispose']);
const manifestPath = 'docs/technical-lead/sprint/contract-freeze.json';
const manifestSha256 = 'c738b6527c40468bfb77e1809ed82fe514f96d7e3621be97a872fba6aff781cf';
const root = new URL('../../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root));
const digest = (contents) => createHash('sha256').update(contents).digest('hex');

export function verifyFrozenPackage(readArtifact = read) {
  const bytes = readArtifact(manifestPath);
  assert.equal(digest(bytes), manifestSha256, 'Frozen manifest changed; TL review and a new explicit pin are required');
  const manifest = JSON.parse(bytes);
  assert.equal(manifest.version, '1.0.0');
  assert.equal(manifest.status, 'FROZEN');
  for (const artifact of manifest.artifacts) {
    assert.equal(digest(readArtifact(artifact.path)), artifact.sha256, 'Frozen artifact changed: ' + artifact.path);
  }
  return manifest;
}

export async function prepareFrozenSpecifications() {
  const manifest = verifyFrozenPackage();
  const original = JSON.parse(read('docs/technical-lead/sprint/contract-fixtures.json'));
  const review = JSON.parse(read('docs/technical-lead/sprint/contract-review-cases.json'));
  const { materialize } = await import('../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs');
  const specifications = [...original.policyCases, ...original.transitionCases, ...review.cases];
  assert.equal(specifications.length, manifest.fixtures.uniqueSpecifications);
  assert.equal(new Set(specifications.map((specification) => specification.id)).size, specifications.length);
  return specifications.map((specification) => {
    assert.equal(specification.execution, 'BLOCKED_DRIVER_BINDING');
    const { state, request } = materialize(specification, review.setups);
    assert.ok(Number.isFinite(Date.parse(state.now)), 'Fixture clock must be explicit');
    return {
      caseId: specification.id,
      schemaVersion: 'fixture-input-v1',
      execution: 'BLOCKED_DRIVER_BINDING',
      proofScope: 'SPECIFICATION_ONLY',
      resetInputSpecification: { caseId: specification.id, setup: state, clock: { now: state.now } },
      requestSpecification: request,
      canonicalSpecification: structuredClone(specification),
      bindingRequirements: ['Accepted CORE SQL/identity/policy adapter and COACH grant integration', 'Explicit provider/session/principal/bootstrap bindings; no fixture actor bypass', 'Reviewed action-to-HTTP request mapping and real authorized positive controls'],
    };
  });
}

export function createUnboundSelectedAdapter() {
  return Object.freeze(Object.fromEntries(adapterOperations.map((operation) => [operation, async () => {
    const error = new Error('Selected adapter is unbound; accepted CORE/COACH implementations are required');
    error.code = 'QA_ADAPTER_UNBOUND';
    error.operation = operation;
    throw error;
  }])));
}

export async function preparationInventory() {
  const specifications = await prepareFrozenSpecifications();
  const requirements = JSON.parse(read('tests/security/fixtures/selected-adapter-requirements.json'));
  return {
    contractVersion: '1.0.0',
    contractStatus: 'FROZEN',
    freezeCommit,
    noticeCommit,
    execution: 'BLOCKED_DRIVER_BINDING',
    proofScope: 'SPECIFICATION_ONLY',
    adapterOperations,
    adapterBound: false,
    credentialsIssued: 0,
    sqlConnectionsOpened: 0,
    applicationRequestsExecuted: 0,
    managedProviderProof: 'NOT_RUN',
    postgresProof: 'NOT_RUN',
    qa02: 'NOT_PASSED',
    preparedSpecifications: specifications.map(({ caseId, execution }) => ({ caseId, execution })),
    selectedRequirements: requirements.cases.map(({ id, proofRequired }) => ({ id, execution: requirements.execution, proofRequired })),
    coverageNote: 'These specification inventories are separate from, and do not execute or reduce, the existing 354-case access matrix.',
  };
}
