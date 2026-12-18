// Mirrors the limits the server enforces on a saved profile (imulab-backend validateProfileSave).
// A backend test checks that this file and the server agree. Messages never include the entered values.

const DOB = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(value: string): boolean {
  if (!DOB.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function numberOutside(value: unknown, min: number, max: number, integer = false): boolean {
  if (value === undefined || value === null) return false;
  return typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isSafeInteger(value));
}

function textTooLong(value: unknown, max: number): boolean {
  return value !== undefined && value !== null && (typeof value !== "string" || value.length > max);
}

// The database cannot store U+0000 or unpaired surrogates, so the server refuses them as invalid input.
function unstorable(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(unstorable);
  if (typeof value !== "string") return false;
  for (let i = 0; i < value.length; i += 1) {
    const unit = value.charCodeAt(i);
    if (unit === 0) return true;
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function listProblem(value: unknown): boolean {
  return !Array.isArray(value) || value.length > 20 || value.some((item) => typeof item !== "string" || item.length < 1 || item.length > 100);
}

/** Returns plain-language problems with the answers that the server would refuse. Empty means acceptable. */
export function profileLimitProblems(profile: Record<string, unknown>, now: () => number = Date.now): string[] {
  const problems: string[] = [];
  if (numberOutside(profile.heightCm, 50, 260)) problems.push("Height must be between 50 and 260 cm.");
  if (numberOutside(profile.weightKg, 20, 400)) problems.push("Weight must be between 20 and 400 kg.");
  if (numberOutside(profile.trainingDaysPerWeek, 0, 7, true)) problems.push("Training days must be a whole number from 0 to 7.");
  if (numberOutside(profile.sessionMinutes, 0, 600, true)) problems.push("Session length must be a whole number of minutes up to 600.");
  const dob = profile.dateOfBirthIso;
  if (dob !== undefined && dob !== null) {
    if (typeof dob !== "string" || !isCalendarDate(dob) || dob < "1900-01-01" || Date.parse(`${dob}T00:00:00Z`) > now()) {
      problems.push("Date of birth must be a real date in the past.");
    }
  }
  if (listProblem(profile.goals ?? [])) problems.push("Choose up to 20 goals, each up to 100 characters.");
  if (listProblem(profile.mainIssues ?? [])) problems.push("Choose up to 20 issues, each up to 100 characters.");
  if (textTooLong(profile.goalNotesOther, 1000) || textTooLong(profile.issuesFreeText, 1000)) problems.push("Notes about goals and issues can be up to 1000 characters.");
  if (textTooLong(profile.notes, 2000)) problems.push("Notes can be up to 2000 characters.");
  if (textTooLong(profile.dietStyleOther, 200)) problems.push("Diet description can be up to 200 characters.");
  if (Object.values(profile).some(unstorable)) problems.push("Some text contains characters that cannot be saved. Remove unusual symbols and try again.");
  if (profile.dietStyleOther !== undefined && profile.dietStyleOther !== null && profile.dietStyle !== "other") {
    problems.push("A diet description is only used when the diet style is Other.");
  }
  return problems;
}
