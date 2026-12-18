import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  actorCases, coachCases, contractVersion, domainCases, domainGrants, fixtureSchemaVersion,
  freezeCommit, independentCases, prepareCoachCase, scopes, setups, sharedCaseIds, sharedCoachCases,
} from "./frozen-fixtures.mjs";

const root = new URL("../../../", import.meta.url);
const frozenManifest = JSON.parse(readFileSync(new URL("docs/technical-lead/sprint/contract-freeze.json", root), "utf8"));
const byId = (caseId) => coachCases.find((entry) => entry.id === caseId);
const grantById = (prepared, grantId) => prepared.reset.setup.grants.find((entry) => entry.grantId === grantId);

test("COACH uses the pinned frozen 1.0.0 artifacts without changing shared expectations", () => {
  assert.equal(freezeCommit, "8b85aeac9c4516fd1c5d944c69f2667056fc67fb");
  assert.equal(contractVersion, frozenManifest.version);
  assert.equal(fixtureSchemaVersion, "fixture-input-v1");
  assert.equal(frozenManifest.status, "FROZEN");
  for (const artifact of frozenManifest.artifacts) {
    const bytes = readFileSync(new URL(artifact.path, root));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), artifact.sha256, artifact.path);
  }
  const original = JSON.parse(readFileSync(new URL("docs/technical-lead/sprint/contract-fixtures.json", root), "utf8"));
  const supplemental = JSON.parse(readFileSync(new URL("docs/technical-lead/sprint/contract-review-cases.json", root), "utf8"));
  const originals = [...original.policyCases, ...original.transitionCases, ...supplemental.cases];
  assert.equal(originals.length, frozenManifest.fixtures.uniqueSpecifications);
  assert.equal(new Set(sharedCaseIds).size, sharedCaseIds.length);
  for (const entry of sharedCoachCases) assert.deepEqual(entry, originals.find((candidate) => candidate.id === entry.id));
});

test("all cases normalize in isolation and remain blocked at the real driver boundary", () => {
  assert.equal(new Set(coachCases.map((entry) => entry.id)).size, coachCases.length);
  for (const entry of coachCases) {
    const prepared = prepareCoachCase(entry.id);
    assert.equal(prepared.execution, "BLOCKED_DRIVER_BINDING", entry.id);
    assert.equal(prepared.specification.execution, "BLOCKED_DRIVER_BINDING", entry.id);
    assert.equal(prepared.requestBinding, "TL_ROUTE_ADAPTER_REQUIRED", entry.id);
    assert.equal(prepared.reset.caseId, entry.id);
    assert.equal(prepared.reset.setup.now, prepared.reset.clock);
    assert.ok(Number.isFinite(Date.parse(prepared.reset.clock)), entry.id);
    assert.deepEqual(prepared.specification.expected, entry.expected);
    assert.equal(Object.hasOwn(prepared, "request"), false, "no invented HTTP route or runtime adapter");
    assert.equal(Object.hasOwn(prepared, "credential"), false, "no fabricated credential");
    if (entry.positiveControlCaseId) {
      const control = prepareCoachCase(entry.positiveControlCaseId);
      assert.equal(control.specification.expected.httpStatus, 200);
      assert.notEqual(control.reset.caseId, entry.id);
      assert.equal(control.specification.positiveControlCaseId, undefined);
    }
  }
  const first = prepareCoachCase("sharing-stop-all-matching");
  first.reset.setup.grants.length = 0;
  first.specification.expected.revokedGrantIds.length = 0;
  const second = prepareCoachCase("sharing-stop-all-matching");
  assert.equal(second.reset.setup.grants.length, 4);
  assert.equal(second.specification.expected.revokedGrantIds.length, 2);
  assert.throws(() => prepareCoachCase("not-a-fixture"), /Unknown COACH case/);
});

test("owned fixtures use explicit frozen IDs, receipts, scopes, bindings and validity", () => {
  for (const entry of domainCases) {
    const { reset, requestIntent } = prepareCoachCase(entry.id);
    const actor = reset.setup.actors[requestIntent.actorRef];
    const session = reset.setup.sessions[requestIntent.sessionRef];
    assert.equal(actor.subjectId, session.subjectId, entry.id);
    assert.ok(Date.parse(session.expiresAt) > Date.parse(reset.clock), entry.id);
    assert.notEqual(actor.clientId, actor.subjectId, entry.id);
    for (const grant of reset.setup.grants) {
      for (const field of ["grantId", "clientId", "granteeSubjectId", "scope", "selector", "actions", "status", "revision", "approvedBy", "approvedAt", "validFrom", "expiresAt", "revokedAt"]) {
        assert.ok(Object.hasOwn(grant, field), `${entry.id}: ${field}`);
      }
      assert.equal(grant.selector.kind, grant.scope, entry.id);
      assert.notEqual(Boolean(grant.relationshipId), Boolean(grant.assignmentId), entry.id);
      assert.ok(grant.approvalReceiptId, entry.id);
      if (grant.scope === "blood") for (const field of ["panelIds", "observationIds", "analyteKeys"]) {
        assert.ok(Object.hasOwn(grant.selector, field), entry.id);
      }
      assert.ok(Object.values(reset.setup.actors).some((owner) => owner.subjectId === grant.approvedBy && owner.clientId === grant.clientId), entry.id);
    }
    for (const relationship of reset.setup.relationships) {
      assert.ok(["requested", "approved", "rejected", "revoked"].includes(relationship.status), entry.id);
      assert.ok(Object.hasOwn(relationship, "expiresAt"), entry.id);
      assert.ok(Object.hasOwn(relationship, "revokedAt"), entry.id);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(entry)), entry, "fixture inputs contain no undefined fields");
  }
});

test("independent permissions include all sixteen pairs with capable actors and exact selectors", () => {
  assert.equal(independentCases.length, 16);
  for (const entry of independentCases) {
    const prepared = prepareCoachCase(entry.id);
    const { grantedScope, requestedScope } = entry.coverage;
    assert.equal(prepared.reset.setup.grants.length, 1);
    assert.deepEqual(prepared.reset.setup.grants[0], domainGrants[grantedScope]);
    assert.equal(prepared.requestIntent.action, `${requestedScope}.read`);
    assert.ok(prepared.reset.setup.actors["coach-a"].capabilities.includes(`${requestedScope}.read.granted`));
    assert.equal(entry.expected.httpStatus, grantedScope === requestedScope ? 200 : 404);
  }
  assert.equal(byId("coach-independent-mental-to-mental").expected.rawCheckInsExposed, false);
  assert.equal(byId("coach-independent-wearables-to-wearables").expected.cycleExposed, false);
});

test("roster, booking and each relationship state cannot supply a missing scope", () => {
  for (const scope of scopes) {
    const roster = prepareCoachCase(`coach-roster-only-${scope}`);
    assert.equal(roster.reset.setup.rosterProjections.length, 1);
    assert.deepEqual(roster.reset.setup.grants, []);
    assert.deepEqual(roster.reset.setup.relationships, []);
    assert.equal(roster.specification.expected.httpStatus, 404);
    const booking = prepareCoachCase(`coach-booking-only-${scope}`);
    assert.equal(booking.reset.setup.bookingProjections[0].status, "confirmed");
    assert.deepEqual(booking.reset.setup.grants, []);
    assert.deepEqual(booking.reset.setup.relationships, []);
    assert.ok(booking.reset.setup.actors["expert-a"].capabilities.includes(`${scope}.read.granted`));
    assert.equal(booking.specification.expected.httpStatus, 404);
    for (const status of ["requested", "rejected", "revoked"]) {
      const prepared = prepareCoachCase(`coach-relationship-${status}-${scope}`);
      assert.equal(prepared.reset.setup.relationships[0].status, status);
      assert.equal(prepared.specification.expected.httpStatus, 404);
    }
    const approved = prepareCoachCase(`coach-approved-without-grant-${scope}`);
    assert.equal(approved.reset.setup.relationships[0].status, "approved");
    assert.deepEqual(approved.reset.setup.grants, []);
    assert.equal(approved.specification.expected.httpStatus, 404);
  }
});

test("actor isolation has a second-coach positive control and the correct denial precedence", () => {
  assert.equal(actorCases.length, 5);
  const own = prepareCoachCase("coach-second-coach-own-grant");
  assert.equal(own.issueCredential.sessionRef, "coach-b");
  const grant = grantById(own, "grant-b-other");
  assert.equal(grant.granteeSubjectId, own.reset.setup.actors["coach-b"].subjectId);
  assert.equal(grant.clientId, own.reset.setup.resources[own.requestIntent.resourceRef].clientId);
  assert.equal(own.specification.expected.httpStatus, 200);
  for (const id of ["other-coach", "other-athlete", "other-expert"]) assert.equal(byId(`coach-${id}`).expected.httpStatus, 404);
  assert.equal(byId("coach-roster-admin-no-health-capability").expected.httpStatus, 403);
  assert.equal(byId("session-missing").expected.httpStatus, 401);
});

test("stopSharing closes all matching grants while selected revoke preserves overlap", () => {
  const stop = prepareCoachCase("sharing-stop-all-matching");
  assert.equal(stop.requestIntent.operation, "stopSharing");
  const matching = stop.reset.setup.grants.filter((grant) => grant.clientId === stop.requestIntent.clientId && grant.granteeSubjectId === stop.requestIntent.granteeSubjectId && grant.scope === stop.requestIntent.scope);
  assert.deepEqual(stop.specification.expected.revokedGrantIds, matching.map((grant) => grant.grantId));
  assert.deepEqual(stop.specification.expected.unchangedGrantIds, ["grant-plan-a-coach", "grant-b-other"]);
  assert.equal(stop.specification.expected.atomic, true);
  assert.equal(stop.specification.expected.oldApprovalCanReactivate, false);
  assert.equal(stop.specification.expected.replayCanReactivate, false);
  const selected = prepareCoachCase("sharing-revoke-one-keeps-overlap");
  assert.equal(selected.requestIntent.operation, "revokeGrant");
  assert.deepEqual(selected.specification.expected.revokedGrantIds, [selected.requestIntent.grantId]);
  assert.ok(selected.specification.expected.unchangedGrantIds.includes("grant-a-coach-overlap"));
  assert.equal(selected.specification.expected.remainingBloodReadStatus, 200);
});

test("time boundaries preserve validFrom, approval, explicit null and omitted-expiry denial", () => {
  const noExpiry = prepareCoachCase("explicit-null-expiry-approved");
  const receipt = grantById(noExpiry, "grant-a-coach");
  assert.equal(receipt.expiresAt, null);
  assert.equal(receipt.approvalReceiptId, "fixture-approval-null-expiry");
  assert.equal(noExpiry.specification.expected.httpStatus, 200);
  const omitted = prepareCoachCase("grant-omitted-expiresAt");
  assert.equal(Object.hasOwn(grantById(omitted, "grant-a-coach"), "expiresAt"), false);
  assert.equal(omitted.specification.malformedFixture, true);
  assert.equal(omitted.specification.expected.httpStatus, 404);
  for (const [caseId, allowed] of [["grant-validFrom-before", false], ["grant-validFrom-exact", true]]) {
    const prepared = prepareCoachCase(caseId);
    const grant = grantById(prepared, "grant-a-coach");
    assert.equal(Date.parse(prepared.reset.clock) >= Date.parse(grant.validFrom), allowed);
    assert.equal(prepared.specification.expected.httpStatus, allowed ? 200 : 404);
    assert.ok(Date.parse(grant.approvedAt) <= Date.parse(prepared.reset.clock));
  }
  const relationshipExpiry = prepareCoachCase("relationship-exact-expiry");
  assert.equal(relationshipExpiry.reset.clock, relationshipExpiry.reset.setup.relationships[0].expiresAt);
  assert.equal(relationshipExpiry.specification.expected.httpStatus, 404);
  assert.equal(byId("relationship-omitted-expiry").expected.httpStatus, 404);
  assert.equal(byId("grant-expiry-boundary").expected.httpStatus, 404);
});

test("marker identity and field projections do not widen into neighbouring observations or streams", () => {
  const observation = prepareCoachCase("coach-observation-does-not-follow-analyte");
  const bloodGrant = grantById(observation, "coach-fixture-blood");
  assert.ok(bloodGrant.selector.analyteKeys.includes(observation.requestIntent.resource.analyteKey));
  assert.ok(!bloodGrant.selector.observationIds.includes(observation.requestIntent.resource.observationId));
  assert.equal(observation.specification.expected.httpStatus, 404);
  const legacy = byId("legacy-exact-observation-positive");
  assert.equal(legacy.expected.exactObservationRead, 200);
  assert.equal(legacy.expected.differentObservationSameAnalyteRead, 404);
  assert.equal(byId("coach-mental-summary-not-check-in").expected.httpStatus, 404);
  assert.equal(byId("coach-wearable-hrv-not-cycle").expected.httpStatus, 404);
  assert.equal(byId("coach-plans-other-plan").expected.httpStatus, 404);
  assert.equal(byId("coach-read-does-not-send").expected.httpStatus, 404);
});

test("read-only send denial has an approved plans.send control for the same actor and safe plan", () => {
  const denial = prepareCoachCase("coach-read-does-not-send");
  const control = prepareCoachCase(denial.specification.positiveControlCaseId);
  assert.equal(control.requestIntent.action, "plans.send");
  assert.deepEqual(control.requestIntent, denial.requestIntent);
  assert.equal(control.requestIntent.actorRef, "coach-a");
  assert.equal(control.requestIntent.resourceRef, "plan-safe-a");
  assert.equal(control.specification.expected.httpStatus, 200);
  assert.equal(denial.specification.expected.httpStatus, 404);
  const plan = control.reset.setup.resources[control.requestIntent.resourceRef];
  assert.deepEqual(plan, denial.reset.setup.resources[denial.requestIntent.resourceRef]);
  assert.equal(plan.status, "draft");
  assert.equal(plan.sentAt, null);
  assert.equal(plan.reviewState, "approved");
  assert.deepEqual(plan.evidenceResourceRefs, []);
  assert.equal(control.requestIntent.contentVersionId, plan.contentVersionId);
  assert.equal(control.requestIntent.expectedRevision, plan.revision);
  for (const prepared of [control, denial]) {
    assert.deepEqual(prepared.reset.setup.enabledCapabilities, ["plans.send"]);
    assert.equal(prepared.reset.setup.planReviewApproval, `fixture-approved-content-version-${plan.contentVersionId}`);
    assert.ok(prepared.reset.setup.actors["coach-a"].capabilities.includes("plans.send.granted"));
    assert.equal(prepared.execution, "BLOCKED_DRIVER_BINDING");
  }
  const [sendGrant] = control.reset.setup.grants;
  const [readGrant] = denial.reset.setup.grants;
  assert.equal(control.reset.setup.grants.length, 1);
  assert.equal(denial.reset.setup.grants.length, 1);
  assert.equal(sendGrant.scope, "plans");
  assert.deepEqual(sendGrant.selector, readGrant.selector);
  assert.deepEqual(sendGrant.selector.planIds, [plan.planId]);
  assert.deepEqual(sendGrant.actions, ["read", "send"]);
  assert.deepEqual(readGrant.actions, ["read"]);
  assert.equal(sendGrant.status, "active");
  assert.equal(sendGrant.granteeSubjectId, control.reset.setup.actors["coach-a"].subjectId);
  assert.equal(sendGrant.approvedBy, control.reset.setup.actors["athlete-a"].subjectId);
  assert.equal(sendGrant.approvalReceiptId, "fixture-approval-coach-plans-send");
  assert.notEqual(sendGrant.approvalReceiptId, readGrant.approvalReceiptId);
  assert.ok(Date.parse(sendGrant.approvedAt) > Date.parse(readGrant.approvedAt));
  assert.ok(Date.parse(sendGrant.approvedAt) <= Date.parse(control.reset.clock));
  assert.ok(Date.parse(sendGrant.validFrom) <= Date.parse(control.reset.clock));
  assert.ok(Date.parse(sendGrant.expiresAt) > Date.parse(control.reset.clock));
});

test("athlete self-response survives sharing withdrawal without changing sent content", () => {
  const positive = prepareCoachCase("plan-response-positive");
  const plan = positive.reset.setup.resources[positive.requestIntent.resourceRef];
  assert.equal(positive.requestIntent.actorRef, "athlete-a");
  assert.equal(positive.requestIntent.action, "plans.respond");
  assert.equal(positive.requestIntent.contentVersionId, plan.contentVersionId);
  assert.equal(positive.requestIntent.expectedRevision, plan.revision);
  assert.equal(positive.specification.expected.contentChanged, false);
  for (const id of ["plan-response-revoke-first", "plan-response-response-first"]) {
    const prepared = prepareCoachCase(id);
    assert.ok(prepared.reset.setup.actors["athlete-a"].capabilities.includes("plans.respond.self"));
    assert.equal(prepared.specification.expected.athleteOwnResponseAuthorityRemoved, false);
    assert.equal(prepared.specification.expected.responseMayCommitAfterFreshAuthorization, true);
    assert.equal(prepared.specification.expected.acceptedContentImmutable, true);
    assert.equal(prepared.specification.expected.coachEvidenceAfterRevokeExposed, false);
    assert.equal(prepared.specification.expected.unauthorizedNotificationDispatchAdmissions, 0);
  }
  for (const id of ["stale-plan-content-response", "plan-response-same-content-stale-lifecycle"]) assert.equal(byId(id).expected.httpStatus, 409);
  assert.equal(byId("revoked-derived-plan-rationale").expected.storedContentChanged, false);
  assert.equal(byId("revoked-derived-plan-rationale").expected.derivedRationaleExposed, false);
});

test("dispatch admission precedes external effects and never authorizes revoked publication", () => {
  const before = prepareCoachCase("dispatch-revoke-between-read-and-admission");
  const after = prepareCoachCase("dispatch-revoke-between-admission-and-send");
  assert.equal(before.specification.expected.dispatchStartedCommits, 0);
  assert.equal(before.specification.expected.vendorCalls, 0);
  assert.equal(after.specification.expected.dispatchStartedCommits, 1);
  assert.equal(after.specification.expected.networkSendAfterRevokePermittedForAdmittedEffect, true);
  assert.equal(after.specification.expected.additionalAdmissions, 0);
  assert.equal(after.specification.expected.unknownOutcomeState, "reconciliation_required");
  for (const prepared of [before, after]) {
    assert.equal(prepared.specification.expected.initialAuthorization, "allow");
    assert.equal(prepared.specification.expected.publishedHealthResponses, 0);
    assert.ok(prepared.specification.schedule.length > 0);
  }
  assert.equal(setups["coach-domain"].dataMode, "synthetic");
});
