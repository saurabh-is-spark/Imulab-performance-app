import assert from "node:assert/strict";
import test from "node:test";
import { validateProfileSave } from "../../../src/validation/profileSave.mjs";

// The phone checks answers before the final save; the server is the authority. They must never disagree,
// or a user is told to fix something the server accepts, or sees a generic failure. Run with the client hook:
//   node --import ../imulab-client/test/transport/register.mjs --test test/core/request-validation/profile-limits-agree.test.mjs
const { profileLimitProblems } = await import("../../../../imulab-client/lib/profileLimits.ts");
const { toServerProfileFields } = await import("../../../../imulab-client/services/serverProfile.ts");

const now = () => Date.parse("2026-10-30T00:00:00Z");
const text = length => "x".repeat(length);
const base = () => ({ goals: ["endurance"], mainIssues: [], heightCm: 171, weightKg: 62, dateOfBirthIso: "1994-03-12" });
const values = {
  heightCm: [undefined, 0, 49.99, 50, 171.5, 260, 260.01, "170", -1],
  weightKg: [undefined, 19.99, 20, 62, 400, 400.01, "62", 0],
  trainingDaysPerWeek: [undefined, -1, 0, 3, 7, 8, 2.5, "3"],
  sessionMinutes: [undefined, -1, 0, 45, 600, 601, 45.5],
  dateOfBirthIso: [undefined, "1900-01-01", "1899-12-31", "2026-10-30", "2026-10-31", "1994-02-30", "1994-13-01", "94-03-12", "2000-02-29", "1900-02-29", "", "x"],
  goals: [[], ["a"], Array(20).fill("a"), Array(21).fill("a"), [""], [text(100)], [text(101)], [1], ["a\u0000"], ["\ud800"], ["\ud83c\udfc3"]],
  mainIssues: [[], Array(20).fill("a"), Array(21).fill("a"), [text(101)], [""]],
  goalNotesOther: [undefined, "", text(1000), text(1001)],
  issuesFreeText: [undefined, "", text(1000), text(1001)],
  notes: [undefined, "", text(2000), text(2001), "a\u0000b", "\ud800", "x\udc00y", "tempo \ud83d\ude00 run", "\ud83d"],
  dietStyle: [undefined, "balanced", "other"],
  dietStyleOther: [undefined, "", text(200), text(201)],
};

function agree(profile) {
  const shaped = toServerProfileFields(profile);
  let server = true;
  try { validateProfileSave({ expectedVersion: 0, profile: shaped }, { now }); } catch { server = false; }
  const client = profileLimitProblems(shaped, now).length === 0;
  assert.equal(client, server, `client ${client} server ${server} for ${JSON.stringify(shaped).slice(0, 160)}`);
  return server;
}

test("every single-field boundary agrees between the phone and the server", () => {
  let accepted = 0; let rejected = 0;
  for (const [field, list] of Object.entries(values)) {
    for (const value of list) {
      const profile = { ...base(), [field]: value };
      if (field === "dietStyleOther" && value !== undefined) profile.dietStyle = "other";
      agree(profile) ? accepted += 1 : rejected += 1;
    }
  }
  assert.ok(accepted > 20 && rejected > 20, `${accepted} accepted, ${rejected} rejected`);
});

test("random combinations of fields agree, including diet text without the other style", () => {
  let seed = 20261030;
  const next = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let accepted = 0; let rejected = 0;
  for (let i = 0; i < 600; i += 1) {
    const profile = base();
    for (const [field, list] of Object.entries(values)) if (next() < 0.5) profile[field] = list[Math.floor(next() * list.length)];
    agree(profile) ? accepted += 1 : rejected += 1;
  }
  assert.ok(accepted > 10 && rejected > 10, `${accepted} accepted, ${rejected} rejected`);
  assert.equal(agree({ ...base(), dietStyleOther: "ok" }), false, "diet text needs the other style");
  assert.equal(agree({ ...base(), dietStyle: "other", dietStyleOther: "ok" }), true);
});
