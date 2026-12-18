import { RequestBodyError } from "../http.mjs";
import { createRequestValidator } from "./requestValidation.mjs";

const text = maxLength => ({ type: "string", minLength: 0, maxLength });
const optional = descriptor => ({ ...descriptor, optional: true });
const list = { type: "array", minItems: 0, maxItems: 20, items: { type: "string", minLength: 1, maxLength: 100 } };

// Values mirror the client onboarding types. Server-owned fields (clientId, createdAt,
// updatedAt, completedAt), the deprecated age, femaleHealth and wearablePreferences are
// deliberately absent until TL decides their server contract.
const profile = {
  type: "object",
  fields: {
    dateOfBirthIso: optional(text(10)),
    biologicalSex: optional({ type: "enum", values: ["female", "male", "intersex", "prefer_not_to_say"] }),
    heightCm: optional({ type: "number", min: 50, max: 260 }),
    weightKg: optional({ type: "number", min: 20, max: 400 }),
    primarySport: optional({
      type: "enum",
      values: ["hyrox", "running", "cycling", "triathlon", "crossfit", "strength_training", "football",
        "rugby", "combat_sports", "general_fitness", "swimming", "skiing", "endurance"],
    }),
    trainingPhase: optional({
      type: "enum",
      values: ["base_build", "intensification", "competition_peak", "deload", "off_season"],
    }),
    dietStyle: optional({
      type: "enum",
      values: ["balanced", "keto", "low_carb", "high_carb", "mediterranean", "plant_focused", "vegetarian",
        "vegan", "pescatarian", "carnivore", "gluten_free", "dairy_free", "intermittent_fasting", "other"],
    }),
    dietStyleOther: optional(text(200)),
    trainingDaysPerWeek: optional({ type: "integer", min: 0, max: 7 }),
    sessionMinutes: optional({ type: "integer", min: 0, max: 600 }),
    goals: list,
    goalNotesOther: optional(text(1000)),
    mainIssues: list,
    issuesFreeText: optional(text(1000)),
    notes: optional(text(2000)),
  },
};

const validateShape = createRequestValidator({
  type: "object",
  fields: { expectedVersion: { type: "integer", min: 0, max: 2147483647 }, profile,
    idempotencyKey: optional({ type: "string", minLength: 36, maxLength: 36 }) },
});

// PostgreSQL jsonb cannot store U+0000 or unpaired surrogates; refuse them as invalid input, not as a storage outage.
function storable(value) {
  if (typeof value === "string") return !value.includes("\u0000") && value.isWellFormed();
  if (Array.isArray(value)) return value.every(storable);
  return true;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * Validates an already parsed profile-save body: `{ expectedVersion, profile, idempotencyKey? }`.
 * expectedVersion 0 means no profile is saved yet. The optional idempotencyKey is a UUID the client
 * chooses for one logical save, so a retry of an ambiguous save returns the original result instead of
 * a stale-version error. The athlete identity is never read from the body; the caller must take it from
 * the authenticated session. This grants no authorization, stores nothing and returns the original
 * value on success.
 */
export function validateProfileSave(body, { now = () => Date.now() } = {}) {
  validateShape(body);
  const { dateOfBirthIso, dietStyle, dietStyleOther } = body.profile;
  if (body.idempotencyKey !== undefined && !UUID.test(body.idempotencyKey)) throw new RequestBodyError("invalid");
  if (!Object.values(body.profile).every(storable)) throw new RequestBodyError("invalid");
  if (dateOfBirthIso !== undefined &&
      (!isCalendarDate(dateOfBirthIso) || dateOfBirthIso < "1900-01-01" ||
       Date.parse(`${dateOfBirthIso}T00:00:00Z`) > now())) throw new RequestBodyError("invalid");
  if (dietStyleOther !== undefined && dietStyle !== "other") throw new RequestBodyError("invalid");
  return body;
}
