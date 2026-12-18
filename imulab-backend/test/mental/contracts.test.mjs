import assert from "node:assert/strict";
import test from "node:test";
import { directoryEntry, experts, fixtureMetadata, sessionListing } from "../experts/fixtures.ts";
import {
  checkIn, checkInDefinition, completion, completionCases, contentCases,
  correctedCheckIn, goal, goalDefinition, invalidCompletionCases,
  mentalSessions, pendingProgramme, permissionCases, profile, programme,
  repeatCompletion, summary, summaryGrant, withdrawnProgramme,
} from "./fixtures.ts";

test("six MentalFitness entities link exact versions and the same athlete", () => {
  assert.equal(fixtureMetadata.liveEnabled, false);
  assert.ok(experts.some((expert) => expert.id === programme.expertId));
  assert.equal(profile.athleteId, goal.athleteId);
  assert.equal(profile.id, goal.profileId);
  assert.ok(profile.goalIds.includes(goal.id));
  assert.deepEqual(goal.goalDefinition, { id: goalDefinition.id, version: goalDefinition.version });
  const assignment = profile.assignments.find((entry) => entry.id === completion.assignmentId);
  assert.ok(assignment);
  assert.deepEqual(assignment.programme, completion.programme);
  assert.deepEqual(assignment.programme, { id: programme.id, version: programme.content.version });
  assert.equal(assignment.expertId, programme.expertId);
  assert.equal(completion.athleteId, profile.athleteId);
  assert.equal(checkIn.athleteId, completion.athleteId);
  assert.equal(checkIn.profileId, profile.id);
  assert.equal(checkIn.completionId, completion.id);
  assert.deepEqual(checkIn.definition, { id: checkInDefinition.content.id, version: checkInDefinition.content.version });
  assert.ok(checkInDefinition.prompts.some((prompt) => prompt.id === checkIn.responses[0].promptId));
  for (const reference of programme.sessions) {
    assert.ok(mentalSessions.some((session) => session.id === reference.id && session.content.version === reference.version));
  }
  assert.ok(programme.sessions.some((reference) => reference.id === completion.session.id && reference.version === completion.session.version));
});

test("programme updates and check-in corrections preserve historical references", () => {
  assert.equal(pendingProgramme.id, programme.id);
  assert.equal(pendingProgramme.content.version, 2);
  assert.deepEqual(pendingProgramme.supersedes, profile.assignments[0].programme);
  assert.equal(completion.programme.version, 1);
  assert.equal(correctedCheckIn.supersedesCheckInId, checkIn.id);
  assert.notEqual(correctedCheckIn.id, checkIn.id);
  assert.notDeepEqual(correctedCheckIn.responses, checkIn.responses);
  assert.equal(checkIn.responses[0].value, "SYNTHETIC_PRIVATE_RESPONSE");
});

test("all content approvals are explicitly synthetic and never live-assignable", () => {
  const contents = [programme.content, pendingProgramme.content, withdrawnProgramme.content,
    ...mentalSessions.map((session) => session.content), goalDefinition, checkInDefinition.content];
  for (const entry of contents) {
    assert.match(entry.artifactReference, /^fixture:/);
    assert.ok(Number.isInteger(entry.version) && entry.version > 0);
    if (entry.review.state === "approved") {
      assert.equal(entry.review.approvalScope, "synthetic_fixture_only");
      assert.match(entry.review.rightsReference, /^fixture-/);
    }
  }
  for (const fixture of contentCases) {
    const eligible = fixture.content.review.state === "approved" && fixture.content.review.approvalScope === "live";
    assert.equal(eligible, fixture.liveAssignable, fixture.id);
  }
});

test("completion retry fixtures retain one record and distinct-session progress", () => {
  for (const fixture of completionCases) {
    assert.equal(fixture.expectedRecords, fixture.sameKey ? 1 : fixture.attempts, fixture.id);
    assert.equal(fixture.expectedError, fixture.sameKey && !fixture.samePayload ? "IDEMPOTENCY_CONFLICT" : null, fixture.id);
  }
  assert.notEqual(repeatCompletion.occurrenceKey, completion.occurrenceKey);
  assert.notEqual(repeatCompletion.idempotencyKey, completion.idempotencyKey);
  const distinctSessions = new Set([completion, repeatCompletion].map((entry) => `${entry.session.id}:${entry.session.version}`));
  assert.equal(distinctSessions.size, summary.completedSessionCount);
  assert.equal(programme.sessions.length, summary.totalSessionCount);
});

test("invalid completion examples fail ownership or assigned-version constraints", () => {
  for (const fixture of invalidCompletionCases) {
    const matchesOwner = fixture.completion.athleteId === profile.athleteId;
    const assigned = programme.sessions.some((reference) => reference.id === fixture.completion.session.id && reference.version === fixture.completion.session.version);
    assert.equal(matchesOwner && assigned, false, fixture.id);
    assert.equal(fixture.expected, matchesOwner ? "CONTENT_UNAVAILABLE" : "NOT_FOUND");
  }
});

for (const fixture of permissionCases) {
  test(`declared permission fixture: ${fixture.id}`, () => {
    const grant = fixture.grant;
    const scope = fixture.operation === "progress_summary" ? "mental.progress_summary"
      : fixture.operation === "check_in_detail" ? "mental.check_in_detail" : null;
    const validGrant = grant !== null && grant.status === "approved" && grant.revokedAt === null
      && grant.approvedAt !== null && grant.approvedByAthleteId === fixture.resourceAthleteId
      && grant.athleteId === fixture.resourceAthleteId && grant.resource.id === fixture.profileId
      && grant.granteeSubjectId === fixture.subjectId
      && Date.parse(fixture.at) >= Date.parse(grant.validFrom)
      && Date.parse(fixture.at) < Date.parse(grant.validUntil)
      && scope !== null && grant.scopes.includes(scope);
    const owner = fixture.verifiedClientId === fixture.resourceAthleteId;
    const readOperation = !["ai_context", "export"].includes(fixture.operation);
    const consistent = fixture.session === "valid" && fixture.hasReadCapability && readOperation && (owner || validGrant);
    assert.equal(consistent ? "allow" : "deny", fixture.expected);
  });
}

test("public and summary allowlists exclude private canaries and other stream access", () => {
  assert.deepEqual(Object.keys(summary).sort(), ["athleteId", "assignmentId", "programme", "completedSessionCount", "totalSessionCount", "asOf"].sort());
  const projections = JSON.stringify([directoryEntry, sessionListing, summary]);
  for (const secret of [goal.privateNote, checkIn.privateNote, checkIn.responses[0].value]) {
    assert.ok(!projections.includes(secret));
  }
  assert.ok(!projections.includes("fixture-subject-expert-001"));
  assert.ok(!projections.includes("fixture:private-"));
  assert.deepEqual(summaryGrant.scopes, ["mental.progress_summary"]);
  assert.equal(permissionCases.find((fixture) => fixture.id === "booked-expert-no-grant").expected, "deny");
});
