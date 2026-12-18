import assert from "node:assert/strict";
import { secretSentinels } from "./fixtures.mjs";

export function assertWear02Observation(scenario, initial, observation) {
  assert.deepEqual(Object.keys(observation).sort(), ["logs", "responseBodies", "result", "summaryHistory"]);
  assert.ok(Array.isArray(observation.logs), `${scenario.id}: logs must be captured`);
  assert.ok(Array.isArray(observation.responseBodies), `${scenario.id}: unfiltered responses must be captured`);
  const exposed = JSON.stringify({ result: observation.result, responseBodies: observation.responseBodies, logs: observation.logs });
  for (const secret of secretSentinels) {
    assert.ok(!exposed.includes(secret), `${scenario.id}: secret exposure`);
  }
  assert.deepEqual(observation.result, scenario.expected, `${scenario.id}: expected lifecycle observations`);
  assert.deepEqual(observation.summaryHistory, initial.summaries, `${scenario.id}: immutable summary history`);
}
