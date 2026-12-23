import assert from "node:assert/strict";
import test from "node:test";
import {
  chooseHealthOption, describeHealth, emptyHealthScreening, healthQuestionsFor, isHealthAnswered, sanitizeHealthScreening, wantsDetail,
} from "../../lib/healthScreening.ts";
import { localFromServer } from "../../services/serverProfile.ts";

const female = healthQuestionsFor({ biologicalSex: "female", cyclePattern: "regular" });
const byId = id => female.find(question => question.id === id);

test("pregnancy is asked only where it applies", () => {
  const ids = person => healthQuestionsFor(person).map(question => question.id);
  assert.deepEqual(ids({ biologicalSex: "female", cyclePattern: "no_cycle" }), ["allergies", "medicines", "pregnancy", "conditions"]);
  assert.deepEqual(ids({ biologicalSex: "female", cyclePattern: "post_menopause" }), ["allergies", "medicines", "conditions"]);
  assert.deepEqual(ids({ biologicalSex: "male" }), ["allergies", "medicines", "conditions"]);
});

test("none and prefer not to say never sit beside another answer", () => {
  const allergies = byId("allergies");
  let screening = emptyHealthScreening();
  assert.equal(isHealthAnswered(allergies, screening), false);
  for (const code of ["none", "milk", "nuts"]) screening = chooseHealthOption(allergies, screening, code);
  assert.deepEqual(screening.answers.allergies, ["milk", "nuts"]);
  screening = chooseHealthOption(allergies, screening, "prefer_not_to_say");
  assert.deepEqual(screening.answers.allergies, ["prefer_not_to_say"]);
  screening = chooseHealthOption(allergies, screening, "prefer_not_to_say");
  assert.equal(isHealthAnswered(allergies, screening), false);
});

test("a single-answer question replaces its answer", () => {
  const pregnancy = byId("pregnancy");
  const screening = chooseHealthOption(pregnancy, chooseHealthOption(pregnancy, emptyHealthScreening(), "none"), "pregnant");
  assert.deepEqual(screening.answers.pregnancy, ["pregnant"]);
});

test("stored answers are cleaned, and contradictions are asked again instead of guessed", () => {
  const clean = sanitizeHealthScreening({
    answers: { allergies: ["none", "nuts"], medicines: ["yes"], conditions: ["kidney", "made_up"], pregnancy: ["none", "pregnant"] },
    details: { medicines: `  ${"x".repeat(300)}  `, conditions: "left over" },
  });
  assert.deepEqual(clean.answers, { medicines: ["yes"], conditions: ["kidney"] });
  assert.equal(clean.details.medicines.length, 200);
  assert.equal(clean.details.conditions, undefined);
  assert.equal(sanitizeHealthScreening(null), undefined);
  assert.equal(sanitizeHealthScreening({ answers: {} }), undefined);
});

test("answers that no longer apply are dropped", () => {
  const stored = { answers: { pregnancy: ["pregnant"], medicines: ["none"] }, details: {} };
  assert.deepEqual(sanitizeHealthScreening(stored, healthQuestionsFor({ biologicalSex: "male" })).answers, { medicines: ["none"] });
});

test("descriptions separate no, not said and not answered", () => {
  const medicines = byId("medicines");
  assert.equal(describeHealth(medicines, emptyHealthScreening()), "Not answered");
  assert.equal(describeHealth(medicines, { answers: { medicines: ["none"] }, details: {} }), "No");
  const taking = { answers: { medicines: ["yes"] }, details: { medicines: "Example tablet" } };
  assert.equal(wantsDetail(medicines, taking), true);
  assert.equal(describeHealth(medicines, taking), "Yes: Example tablet");
});

test("health answers survive a server profile read, because the server does not hold them yet", () => {
  const healthScreening = { answers: { medicines: ["yes"] }, details: {} };
  const saved = { version: 1, profile: { goals: [], mainIssues: [] }, updatedAt: "2026-12-23T00:00:00.000Z" };
  assert.deepEqual(localFromServer(saved, { healthScreening }).healthScreening, healthScreening);
});
