import assert from "node:assert/strict";

export async function verifyLabEventScenario(scenario, driver) {
  await driver.reset(structuredClone(scenario.initial));
  for (const [index, step] of scenario.steps.entries()) {
    const context = `${scenario.id}, delivery ${index + 1}`;
    const result = await driver.ingest(structuredClone(step.request));
    assert.deepEqual(result, {
      decision: step.expected.decision,
      reason: step.expected.reason,
    }, `${context}: disposition`);
    assert.deepEqual(await driver.snapshot(), step.expected.persisted, `${context}: persisted records`);
  }
}
