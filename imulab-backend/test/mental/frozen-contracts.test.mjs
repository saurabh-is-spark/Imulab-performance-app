import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { materialize } from "../../../docs/technical-lead/sprint/checks/validate-contract-fixtures.mjs";
import { checkIn, profile, programme, summaryGrant } from "./fixtures.ts";
import { approvalReceipts, approvedLiveContent, contentVersionsV1, detailGrantV1, grantCasesV1, grantMigrationCases, relationshipV1, subjectMappings, summaryGrantV1 } from "./frozen-fixtures.ts";

function inspectGrantFixture(fixture) {
  if (fixture.capability !== `mental.${fixture.action}.granted`) return 403;
  const grant = fixture.grant;
  const relationship = fixture.relationship;
  const approver = subjectMappings.find((entry) => entry.clientId === fixture.clientId)?.subjectId;
  const receipt = fixture.nullExpiryReceipt;
  const explicitNullExpiry = receipt !== null && receipt.grantId === grant.grantId &&
    receipt.clientId === grant.clientId && receipt.approvedBy === approver && receipt.approvedAt === grant.approvedAt &&
    receipt.expiresAt === null && JSON.stringify(receipt.selector) === JSON.stringify(grant.selector) &&
    JSON.stringify(receipt.actions) === JSON.stringify(grant.actions);
  const activeAt = (approvedAt, validFrom, expiresAt) => approvedAt !== null &&
    Date.parse(fixture.at) >= Date.parse(approvedAt) && Date.parse(fixture.at) >= Date.parse(validFrom) &&
    (expiresAt === null || Date.parse(fixture.at) < Date.parse(expiresAt));
  if (!relationship || relationship.status !== "approved" || relationship.revokedAt !== null ||
      relationship.relationshipId !== grant.relationshipId || grant.assignmentId !== undefined ||
      relationship.clientId !== fixture.clientId || relationship.granteeSubjectId !== fixture.subjectId ||
      relationship.approvedBy !== approver || !activeAt(relationship.approvedAt, relationship.approvedAt, relationship.expiresAt)) return 404;
  if (grant.status !== "active" || grant.revokedAt !== null || grant.clientId !== fixture.clientId ||
      grant.granteeSubjectId !== fixture.subjectId || grant.approvedBy !== approver ||
      !Object.hasOwn(grant, "expiresAt") || (grant.expiresAt === null && !explicitNullExpiry) ||
      !activeAt(grant.approvedAt, grant.validFrom, grant.expiresAt) || !grant.actions.includes(fixture.action)) return 404;
  const registered = { profile: ["progress_summary"], check_in: ["responses", "note"] };
  const selector = grant.selector;
  if (selector.kind !== "mental" || selector.resourceType !== fixture.resourceType ||
      !Array.isArray(selector.resourceIds) || !selector.resourceIds.includes(fixture.resourceId) ||
      !fixture.fields.every((field) => registered[fixture.resourceType].includes(field) && selector.fields.includes(field))) return 404;
  return 200;
}

test("frozen summary migration preserves exact identity, approval and validity", () => {
  assert.equal(summaryGrantV1.grantId, summaryGrant.id);
  assert.equal(summaryGrantV1.clientId, summaryGrant.athleteId);
  assert.notEqual(summaryGrantV1.approvedBy, summaryGrant.approvedByAthleteId);
  assert.equal(subjectMappings.find((entry) => entry.clientId === summaryGrant.approvedByAthleteId).subjectId, summaryGrantV1.approvedBy);
  assert.equal(summaryGrantV1.validFrom, summaryGrant.validFrom);
  assert.equal(summaryGrantV1.expiresAt, summaryGrant.validUntil);
  assert.deepEqual(summaryGrantV1.selector, { kind: "mental", resourceType: "profile", resourceIds: [profile.id], fields: ["progress_summary"] });
  assert.equal(summaryGrantV1.relationshipId, relationshipV1.relationshipId);
  for (const grant of [summaryGrantV1, detailGrantV1]) {
    assert.notEqual(Object.hasOwn(grant, "relationshipId"), Object.hasOwn(grant, "assignmentId"));
    const receipt = approvalReceipts.find((entry) => entry.grantId === grant.grantId);
    assert.ok(receipt);
    assert.equal(receipt.verificationScope, "synthetic");
    assert.equal(receipt.approvedBy, grant.approvedBy);
    assert.equal(receipt.approvedAt, grant.approvedAt);
    assert.deepEqual(receipt.selector, grant.selector);
    assert.deepEqual(receipt.actions, grant.actions);
  }
});

for (const fixture of grantCasesV1) {
  test(`frozen grant specification: ${fixture.id}`, () => {
    assert.equal(inspectGrantFixture(grantCasesV1[0]), 200);
    assert.equal(inspectGrantFixture(fixture), fixture.expected);
  });
}

test("legacy detail, unknown approver and malformed bindings cannot widen access", () => {
  assert.equal(grantMigrationCases.find((entry) => entry.id === "profile-detail-without-exact-approval").decision, "reapproval_required");
  assert.deepEqual(detailGrantV1.selector.resourceIds, [checkIn.id]);
  assert.ok(Date.parse(detailGrantV1.approvedAt) > Date.parse(summaryGrantV1.approvedAt));
  assert.equal(subjectMappings.some((entry) => entry.clientId === "fixture-unmapped-client"), false);
  assert.equal(grantMigrationCases.find((entry) => entry.id === "missing-approver-mapping").decision, "reapproval_required");
  const positive = grantCasesV1[0];
  const noExpiry = structuredClone(positive);
  delete noExpiry.grant.expiresAt;
  assert.equal(inspectGrantFixture(noExpiry), 404);
  assert.equal(inspectGrantFixture({ ...positive, grant: { ...summaryGrantV1, assignmentId: "fixture-booking-is-not-assignment" } }), 404);
  assert.equal(inspectGrantFixture({ ...positive, grant: { ...summaryGrantV1, selector: { kind: "mental", contentIds: [programme.id], fields: ["progress_summary"] } } }), 404);
});

test("frozen canonical positive and malformed selector fixtures agree after normalization", () => {
  const review = JSON.parse(readFileSync(new URL("../../../docs/technical-lead/sprint/contract-review-cases.json", import.meta.url)));
  const positiveCase = review.cases.find((entry) => entry.id === "mental-grant-complete-positive");
  const normalized = materialize(positiveCase);
  assert.equal(review.contractVersion, "1.0.0");
  assert.equal(review.status, "FROZEN");
  assert.equal(positiveCase.execution, "BLOCKED_DRIVER_BINDING");
  assert.equal(positiveCase.expected.httpStatus, 200);
  assert.deepEqual(normalized.state.grants[0].selector.fields, summaryGrantV1.selector.fields);
  assert.equal(normalized.state.grants[0].selector.resourceType, summaryGrantV1.selector.resourceType);
  assert.equal(normalized.state.grants[0].selector.resourceIds[0], normalized.request.resource.id);
  assert.ok(normalized.state.relationships.some((entry) => entry.relationshipId === normalized.state.grants[0].relationshipId));
  const malformed = review.cases.find((entry) => entry.id === "mental-content-only-cannot-select-profile");
  assert.equal(malformed.expected.httpStatus, 404);
  assert.equal(materialize(malformed).state.grants[0].selector.resourceType, undefined);
});

test("rights scope and pending review map without creating approved live content", () => {
  assert.equal(contentVersionsV1[0].status, "approved");
  assert.equal(contentVersionsV1[1].status, "draft");
  assert.equal(contentVersionsV1[0].contentId, programme.id);
  for (const content of contentVersionsV1) {
    assert.equal(content.approvalScope, "synthetic");
    assert.match(content.contentRef, /^fixture:/);
  }
  assert.deepEqual(approvedLiveContent, []);
});
