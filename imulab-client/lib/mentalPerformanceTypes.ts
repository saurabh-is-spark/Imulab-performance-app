import type {
  ContentVersionReference,
  ExperienceRecord,
  ExpertId,
  IanaTimeZone,
  UtcInstant,
  VersionedExpertContent,
} from "./expertSessionTypes";

export interface MentalProgrammeAssignment {
  id: string;
  programme: ContentVersionReference;
  expertId: ExpertId;
  goalIds: string[];
  assignedAt: UtcInstant;
  assignedBySubjectId: string;
  status: "active" | "completed" | "withdrawn";
  contextReferences: {
    kind: "training" | "competition";
    id: string;
    revision: number;
  }[];
}

export interface MentalFitnessProfile extends ExperienceRecord {
  athleteId: string;
  timeZone: IanaTimeZone;
  goalIds: string[];
  assignments: MentalProgrammeAssignment[];
  preferences: { preferredSessionMinutes: number | null };
}

export interface MentalFitnessGoal extends ExperienceRecord {
  athleteId: string;
  profileId: string;
  goalDefinition: ContentVersionReference;
  status: "active" | "achieved" | "archived";
  targetLocalDate: string | null;
  privateNote: string | null;
}

export interface MentalFitnessProgramme extends ExperienceRecord {
  content: VersionedExpertContent;
  expertId: ExpertId;
  title: string;
  goalDefinitions: ContentVersionReference[];
  sessions: ContentVersionReference[];
  supersedes: ContentVersionReference | null;
}

export interface MentalFitnessSession extends ExperienceRecord {
  content: VersionedExpertContent;
  expertId: ExpertId;
  title: string;
  durationMinutes: number;
  format: "text" | "audio" | "video";
  checkInDefinition: ContentVersionReference | null;
}

export interface MentalFitnessCompletion extends ExperienceRecord {
  athleteId: string;
  assignmentId: string;
  programme: ContentVersionReference;
  session: ContentVersionReference;
  occurrenceKey: string;
  completedAt: UtcInstant;
  recordedAt: UtcInstant;
  idempotencyKey: string;
}

export interface MentalFitnessCheckIn extends ExperienceRecord {
  athleteId: string;
  profileId: string;
  completionId: string | null;
  definition: ContentVersionReference;
  recordedAt: UtcInstant;
  responses: { promptId: string; value: string | number | null }[];
  privateNote: string | null;
  supersedesCheckInId: string | null;
}

export type MentalDataScope = "mental.progress_summary" | "mental.check_in_detail";

export interface MentalDataGrant extends ExperienceRecord {
  athleteId: string;
  granteeSubjectId: string;
  resource: { kind: "mental_profile"; id: string };
  scopes: MentalDataScope[];
  status: "requested" | "approved" | "rejected" | "revoked";
  approvedByAthleteId: string | null;
  approvedAt: UtcInstant | null;
  validFrom: UtcInstant;
  validUntil: UtcInstant;
  revokedAt: UtcInstant | null;
}

export interface MentalProgressSummary {
  athleteId: string;
  assignmentId: string;
  programme: ContentVersionReference;
  completedSessionCount: number;
  totalSessionCount: number;
  asOf: UtcInstant;
}

export type MentalSelectorV1 = {
  kind: "mental";
  resourceType: "profile" | "assignment" | "check_in" | "progress_summary";
  resourceIds: string[] | "all";
  fields: string[];
  contentVersions?: { contentId: string; version: number }[];
};

export type MentalGrantV1 = {
  grantId: string;
  clientId: string;
  granteeSubjectId: string;
  scope: "mental";
  selector: MentalSelectorV1;
  actions: ("read" | "export" | "ai_context")[];
  status: "pending" | "active" | "revoked" | "expired";
  revision: number;
  approvedBy: string | null;
  approvedAt: UtcInstant | null;
  validFrom: UtcInstant;
  expiresAt: UtcInstant | null;
  revokedAt: UtcInstant | null;
} & (
  | { relationshipId: string; assignmentId?: never }
  | { assignmentId: string; relationshipId?: never }
);

export interface MentalRelationshipV1 {
  relationshipId: string;
  clientId: string;
  granteeSubjectId: string;
  kind: "coach" | "expert";
  status: "requested" | "approved" | "rejected" | "revoked";
  revision: number;
  requestedBy: string;
  requestedAt: UtcInstant;
  approvedBy: string | null;
  approvedAt: UtcInstant | null;
  revokedBy: string | null;
  revokedAt: UtcInstant | null;
  expiresAt: UtcInstant | null;
}
