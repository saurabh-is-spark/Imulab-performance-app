import assert from "node:assert/strict";
import { test } from "node:test";
import { validateProfileSave } from "../../../src/validation/profileSave.mjs";
import { RequestBodyError } from "../../../src/http.mjs";

const sentinel = "PRIVATE_HEALTH_VALUE";
const now = () => Date.parse("2026-10-30T00:00:00Z");
const valid = () => ({
  expectedVersion: 0,
  profile: {
    dateOfBirthIso: "1994-03-12", biologicalSex: "female", heightCm: 171.5, weightKg: 62,
    primarySport: "running", trainingPhase: "base_build", dietStyle: "balanced",
    trainingDaysPerWeek: 5, sessionMinutes: 60, goals: ["endurance"], mainIssues: [], notes: "Synthetic.",
  },
});

function invalid(body) {
  assert.throws(() => validateProfileSave(body, { now }), error => {
    assert.ok(error instanceof RequestBodyError);
    assert.equal(error.status, 400);
    assert.equal(error.code, "VALIDATION_FAILED");
    assert.equal(`${error.stack}${JSON.stringify(error)}`.includes(sentinel), false);
    return true;
  });
}

test("accepts a complete and a minimal synthetic profile and returns the original value", () => {
  const body = valid();
  assert.equal(validateProfileSave(body, { now }), body);
  const minimal = { expectedVersion: 3, profile: { goals: [], mainIssues: [] } };
  assert.equal(validateProfileSave(minimal, { now }), minimal);
});

test("rejects server-owned, unsupported and unknown fields so identity cannot come from the body", () => {
  for (const key of ["clientId", "createdAt", "updatedAt", "completedAt", "age", "femaleHealth",
    "wearablePreferences", "role", "__proto__", sentinel]) {
    const body = valid();
    Object.defineProperty(body.profile, key, { value: "x", enumerable: true, configurable: true, writable: true });
    invalid(body);
  }
  for (const key of ["clientId", "userId", "role", sentinel]) invalid({ ...valid(), [key]: "other" });
});

test("requires an integer expectedVersion and rejects stale-version bypass shapes", () => {
  const { profile } = valid();
  for (const expectedVersion of [undefined, null, -1, 1.5, "1", 2147483648, NaN, Infinity, true]) {
    invalid({ expectedVersion, profile });
  }
  invalid({ profile });
});

test("rejects out-of-range, wrong-type and null profile values", () => {
  const cases = [
    ["heightCm", 49.9], ["heightCm", 261], ["heightCm", "171"], ["weightKg", 19], ["weightKg", 401],
    ["weightKg", null], ["trainingDaysPerWeek", 8], ["trainingDaysPerWeek", 2.5], ["sessionMinutes", -1],
    ["sessionMinutes", 601], ["biologicalSex", "other"], ["primarySport", "golf"], ["trainingPhase", ""],
    ["dietStyle", "Balanced"], ["notes", "x".repeat(2001)], ["goalNotesOther", 5], ["issuesFreeText", sentinel.repeat(100)],
  ];
  for (const [key, value] of cases) {
    const body = valid();
    body.profile[key] = value;
    invalid(body);
  }
});

test("bounds lists and rejects empty, oversized or non-string entries", () => {
  for (const goals of [Array(21).fill("a"), [""], ["a".repeat(101)], [1], "a", null, [sentinel, null]]) {
    const body = valid();
    body.profile.goals = goals;
    invalid(body);
  }
  const missing = valid();
  delete missing.profile.goals;
  invalid(missing);
});

test("accepts only real past calendar dates for date of birth", () => {
  for (const dateOfBirthIso of ["1994-02-30", "1994-13-01", "94-03-12", "1994/03/12", "1899-12-31", "2026-10-31",
    "2999-01-01", "1994-03-12T00:00", ` 1994-03-12`, 19940312]) {
    const body = valid();
    body.profile.dateOfBirthIso = dateOfBirthIso;
    invalid(body);
  }
  for (const dateOfBirthIso of ["2026-10-30", "2000-02-29", "1900-01-01"]) {
    const body = valid();
    body.profile.dateOfBirthIso = dateOfBirthIso;
    assert.equal(validateProfileSave(body, { now }), body);
  }
});

test("allows dietStyleOther only with dietStyle other", () => {
  const body = valid();
  body.profile.dietStyleOther = "Synthetic detail";
  invalid(body);
  body.profile.dietStyle = "other";
  assert.equal(validateProfileSave(body, { now }), body);
  delete body.profile.dietStyle;
  invalid(body);
});

test("rejects non-object roots and array profiles", () => {
  for (const body of [null, undefined, [], "x", 1, { expectedVersion: 0, profile: [] }, { expectedVersion: 0, profile: null }]) {
    invalid(body);
  }
});

test("accepts only a well-formed UUID as the optional idempotency key", () => {
  const key = "3b241101-e2bb-4255-8caf-4136c566a962";
  const body = valid();
  body.idempotencyKey = key;
  assert.equal(validateProfileSave(body, { now }), body);
  body.idempotencyKey = key.toUpperCase();
  assert.equal(validateProfileSave(body, { now }), body);
  for (const bad of ["", "x", key.slice(1), `${key}0`, key.replace(/-/g, ""), "3b241101-e2bb-4255-8caf-4136c566a96z", null, 5, [], {}, ` ${key.slice(1)}`]) {
    const attempt = valid();
    attempt.idempotencyKey = bad;
    invalid(attempt);
  }
});

test("rejects characters the database cannot store, and accepts well-formed text including emoji", () => {
  for (const bad of ["a\u0000b", "\ud800", "a\udc00b", "x\ud83d", "\udc00\ud83d"]) {
    for (const place of ["notes", "goals", "mainIssues", "issuesFreeText", "goalNotesOther"]) {
      const body = valid();
      body.profile[place] = place === "goals" || place === "mainIssues" ? [bad] : bad;
      invalid(body);
    }
  }
  const body = valid();
  body.profile.notes = "Tempo run 😀 é 目";
  body.profile.goals = ["🏃"];
  assert.equal(validateProfileSave(body, { now }), body);
});
