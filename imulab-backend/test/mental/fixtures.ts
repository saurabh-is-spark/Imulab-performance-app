import type {
  MentalDataGrant,
  MentalFitnessCheckIn,
  MentalFitnessCompletion,
  MentalFitnessGoal,
  MentalFitnessProfile,
  MentalFitnessProgramme,
  MentalFitnessSession,
  MentalProgressSummary,
} from "../../../imulab-client/lib/mentalPerformanceTypes.ts";
import type { VersionedExpertContent } from "../../../imulab-client/lib/expertSessionTypes.ts";
import { content, fixtureInstant, record } from "../experts/fixtures.ts";

export const goalDefinition = content("fixture-goal-definition-001");
export const checkInDefinition = {
  content: content("fixture-check-in-definition-001"),
  prompts: [{ id: "fixture-prompt-001", inputType: "text_placeholder" }],
};

export const mentalSessions: MentalFitnessSession[] = [
  {
    ...record("fixture-mental-session-001"),
    content: content("fixture-mental-session-001"),
    expertId: "fixture-expert-001",
    title: "Synthetic session placeholder A",
    durationMinutes: 5,
    format: "text",
    checkInDefinition: { id: "fixture-check-in-definition-001", version: 1 },
  },
  {
    ...record("fixture-mental-session-002"),
    content: content("fixture-mental-session-002"),
    expertId: "fixture-expert-001",
    title: "Synthetic session placeholder B",
    durationMinutes: 5,
    format: "audio",
    checkInDefinition: null,
  },
];

export const programme: MentalFitnessProgramme = {
  ...record("fixture-programme-001"),
  content: content("fixture-programme-001"),
  expertId: "fixture-expert-001",
  title: "Synthetic programme placeholder",
  goalDefinitions: [{ id: goalDefinition.id, version: goalDefinition.version }],
  sessions: mentalSessions.map((session) => ({ id: session.id, version: session.content.version })),
  supersedes: null,
};

export const pendingProgramme: MentalFitnessProgramme = {
  ...programme,
  revision: 2,
  content: { ...content(programme.id, programme.expertId, 2), review: { state: "pending_review", submittedAt: fixtureInstant } },
  supersedes: { id: programme.id, version: 1 },
};

export const withdrawnProgramme: MentalFitnessProgramme = {
  ...programme,
  id: "fixture-programme-002",
  content: { ...content("fixture-programme-002"), review: { state: "withdrawn", withdrawnAt: fixtureInstant, reasonCode: "FIXTURE_WITHDRAWAL" } },
};

export const profile: MentalFitnessProfile = {
  ...record("fixture-mental-profile-001"),
  athleteId: "fixture-athlete-001",
  timeZone: "Europe/London",
  goalIds: ["fixture-goal-001"],
  assignments: [{
    id: "fixture-assignment-001",
    programme: { id: programme.id, version: 1 },
    expertId: "fixture-expert-001",
    goalIds: ["fixture-goal-001"],
    assignedAt: fixtureInstant,
    assignedBySubjectId: "fixture-subject-athlete-001",
    status: "active",
    contextReferences: [],
  }],
  preferences: { preferredSessionMinutes: 5 },
};

export const goal: MentalFitnessGoal = {
  ...record("fixture-goal-001"),
  athleteId: profile.athleteId,
  profileId: profile.id,
  goalDefinition: { id: goalDefinition.id, version: 1 },
  status: "active",
  targetLocalDate: "2026-11-01",
  privateNote: "SYNTHETIC_PRIVATE_GOAL_NOTE",
};

export const completion: MentalFitnessCompletion = {
  ...record("fixture-completion-001"),
  athleteId: profile.athleteId,
  assignmentId: "fixture-assignment-001",
  programme: { id: programme.id, version: 1 },
  session: { id: mentalSessions[0].id, version: 1 },
  occurrenceKey: "fixture-occurrence-001",
  completedAt: fixtureInstant,
  recordedAt: fixtureInstant,
  idempotencyKey: "fixture-complete-001",
};

export const checkIn: MentalFitnessCheckIn = {
  ...record("fixture-check-in-001"),
  athleteId: profile.athleteId,
  profileId: profile.id,
  completionId: completion.id,
  definition: { id: checkInDefinition.content.id, version: 1 },
  recordedAt: fixtureInstant,
  responses: [{ promptId: "fixture-prompt-001", value: "SYNTHETIC_PRIVATE_RESPONSE" }],
  privateNote: "SYNTHETIC_PRIVATE_CHECK_IN_NOTE",
  supersedesCheckInId: null,
};

export const correctedCheckIn: MentalFitnessCheckIn = {
  ...checkIn,
  ...record("fixture-check-in-002"),
  responses: [{ promptId: "fixture-prompt-001", value: "SYNTHETIC_CORRECTED_RESPONSE" }],
  supersedesCheckInId: checkIn.id,
};

export const summary: MentalProgressSummary = {
  athleteId: profile.athleteId,
  assignmentId: "fixture-assignment-001",
  programme: { id: programme.id, version: 1 },
  completedSessionCount: 1,
  totalSessionCount: 2,
  asOf: fixtureInstant,
};

export const summaryGrant: MentalDataGrant = {
  ...record("fixture-grant-001"),
  athleteId: profile.athleteId,
  granteeSubjectId: "fixture-subject-expert-001",
  resource: { kind: "mental_profile", id: profile.id },
  scopes: ["mental.progress_summary"],
  status: "approved",
  approvedByAthleteId: profile.athleteId,
  approvedAt: fixtureInstant,
  validFrom: fixtureInstant,
  validUntil: "2026-10-01T00:00:00.000Z",
  revokedAt: null,
};

type PermissionCase = {
  id: string;
  session: "valid" | "anonymous" | "forged" | "expired" | "revoked";
  subjectId: string;
  verifiedClientId: string | null;
  hasReadCapability: boolean;
  resourceAthleteId: string;
  profileId: string;
  operation: "private_profile" | "progress_summary" | "check_in_detail" | "ai_context" | "export";
  at: string;
  relationship: "none" | "booked_expert" | "roster_coach" | "subscriber" | "session_admin" | "content_reviewer";
  grant: MentalDataGrant | null;
  expected: "allow" | "deny";
};

function permissionCase(id: string, changes: Partial<Omit<PermissionCase, "id">>): PermissionCase {
  return {
    id,
    session: "valid",
    subjectId: "fixture-subject-expert-001",
    verifiedClientId: null,
    hasReadCapability: true,
    resourceAthleteId: profile.athleteId,
    profileId: profile.id,
    operation: "progress_summary",
    at: fixtureInstant,
    relationship: "none",
    grant: null,
    expected: "deny",
    ...changes,
  };
}

export const permissionCases: PermissionCase[] = [
  permissionCase("owner-private-profile", { subjectId: "fixture-subject-athlete-001", verifiedClientId: profile.athleteId, operation: "private_profile", expected: "allow" }),
  permissionCase("owner-check-in", { subjectId: "fixture-subject-athlete-001", verifiedClientId: profile.athleteId, operation: "check_in_detail", expected: "allow" }),
  permissionCase("unmapped-subject-is-not-owner", { subjectId: profile.athleteId, operation: "private_profile" }),
  permissionCase("other-athlete", { subjectId: "fixture-athlete-002", operation: "private_profile" }),
  permissionCase("anonymous-owner-id", { session: "anonymous", subjectId: "fixture-subject-athlete-001", verifiedClientId: profile.athleteId }),
  permissionCase("forged-owner-id", { session: "forged", subjectId: "fixture-subject-athlete-001", verifiedClientId: profile.athleteId }),
  permissionCase("expired-owner-session", { session: "expired", subjectId: "fixture-subject-athlete-001", verifiedClientId: profile.athleteId }),
  permissionCase("revoked-owner-session", { session: "revoked", subjectId: "fixture-subject-athlete-001", verifiedClientId: profile.athleteId }),
  permissionCase("booked-expert-no-grant", { relationship: "booked_expert" }),
  permissionCase("roster-coach-no-grant", { subjectId: "fixture-coach-001", relationship: "roster_coach" }),
  permissionCase("subscriber-no-grant", { subjectId: "fixture-athlete-002", relationship: "subscriber" }),
  permissionCase("session-admin-no-grant", { subjectId: "fixture-admin-001", relationship: "session_admin", operation: "check_in_detail" }),
  permissionCase("reviewer-no-grant", { subjectId: "fixture-reviewer-001", relationship: "content_reviewer", operation: "check_in_detail" }),
  permissionCase("approved-summary", { grant: summaryGrant, expected: "allow" }),
  permissionCase("grant-without-capability", { grant: summaryGrant, hasReadCapability: false }),
  permissionCase("wrong-athlete-grant", { resourceAthleteId: "fixture-athlete-002", grant: summaryGrant }),
  permissionCase("wrong-profile-grant", { profileId: "fixture-mental-profile-002", grant: summaryGrant }),
  permissionCase("wrong-grantee", { subjectId: "fixture-subject-expert-002", grant: summaryGrant }),
  permissionCase("requested-grant", { grant: { ...summaryGrant, status: "requested", approvedAt: null, approvedByAthleteId: null } }),
  permissionCase("rejected-grant", { grant: { ...summaryGrant, status: "rejected", approvedAt: null, approvedByAthleteId: null } }),
  permissionCase("revoked-grant", { grant: { ...summaryGrant, revision: 2, status: "revoked", revokedAt: fixtureInstant } }),
  permissionCase("revocation-tombstone", { grant: { ...summaryGrant, revokedAt: fixtureInstant } }),
  permissionCase("expiry-boundary", { at: summaryGrant.validUntil, grant: summaryGrant }),
  permissionCase("not-yet-valid", { at: "2026-09-18T09:59:59.000Z", grant: summaryGrant }),
  permissionCase("expert-self-approval", { grant: { ...summaryGrant, approvedByAthleteId: "fixture-subject-expert-001" } }),
  permissionCase("summary-not-private-profile", { operation: "private_profile", grant: summaryGrant }),
  permissionCase("summary-not-check-in", { operation: "check_in_detail", grant: summaryGrant }),
  permissionCase("explicit-check-in-grant", { operation: "check_in_detail", grant: { ...summaryGrant, scopes: ["mental.check_in_detail"] }, expected: "allow" }),
  permissionCase("detail-not-summary", { grant: { ...summaryGrant, scopes: ["mental.check_in_detail"] } }),
  permissionCase("summary-not-ai", { operation: "ai_context", grant: summaryGrant }),
  permissionCase("read-not-export", { operation: "export", grant: summaryGrant }),
];

export const contentCases: { id: string; content: VersionedExpertContent; liveAssignable: boolean }[] = [
  { id: "fixture-approval-is-not-live", content: programme.content, liveAssignable: false },
  { id: "pending-review", content: pendingProgramme.content, liveAssignable: false },
  { id: "draft", content: { ...programme.content, review: { state: "draft", submittedAt: null } }, liveAssignable: false },
  { id: "withdrawn", content: withdrawnProgramme.content, liveAssignable: false },
];

export const completionCases = [
  { id: "same-payload-retry", attempts: 2, sameKey: true, samePayload: true, expectedRecords: 1, expectedError: null },
  { id: "changed-payload-retry", attempts: 2, sameKey: true, samePayload: false, expectedRecords: 1, expectedError: "IDEMPOTENCY_CONFLICT" },
  { id: "intentional-repeat", attempts: 2, sameKey: false, samePayload: false, expectedRecords: 2, expectedError: null },
] as const;

export const repeatCompletion: MentalFitnessCompletion = { ...completion, ...record("fixture-completion-002"), occurrenceKey: "fixture-occurrence-002", idempotencyKey: "fixture-complete-002" };
export const invalidCompletionCases = [
  { id: "wrong-athlete", completion: { ...completion, athleteId: "fixture-athlete-002" }, expected: "NOT_FOUND" },
  { id: "unassigned-session", completion: { ...completion, session: { id: "fixture-unassigned-session", version: 1 } }, expected: "CONTENT_UNAVAILABLE" },
  { id: "wrong-session-version", completion: { ...completion, session: { ...completion.session, version: 2 } }, expected: "CONTENT_UNAVAILABLE" },
] as const;
