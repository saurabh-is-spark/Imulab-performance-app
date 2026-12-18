import { networkAttempts } from "./local-only.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { syntheticFixture } from "../fixture.mjs";
import { verifyProbeJwt } from "../probe.mjs";
import { createCandidate } from "./candidate.mjs";

const cases = [
  { name: "real UNKNOWN_KEY", probeCode: "UNKNOWN_KEY", jwks: { keys: [] }, status: 503 },
  { name: "real DEPENDENCY_UNAVAILABLE", probeCode: "DEPENDENCY_UNAVAILABLE", jwks: { keys: null }, status: 503 },
  { name: "real INVALID_CREDENTIAL", probeCode: "INVALID_CREDENTIAL", wrongIssuer: true, status: 401 },
  { name: "internal verifier failure", error: new TypeError("synthetic private verifier detail"), status: 503 },
  { name: "unknown probe failure", error: Object.assign(new Error("synthetic private detail"), { probeCode: "UNRECOGNIZED" }), status: 503 },
  { name: "unrecognized error.code namespace", error: Object.assign(new Error("synthetic private detail"), { code: "INVALID_CREDENTIAL" }), status: 503 },
];

for (const scenario of cases) {
  test(`verifier boundary: ${scenario.name} maps to ${scenario.status} before effects`, async () => {
    const signing = syntheticFixture();
    const claims = { ...signing.sampleClaims, imulab_session_started_ms: signing.now() };
    const token = signing.signToken(claims);
    assert.deepEqual(verifyProbeJwt(token, signing.publicJwks, signing.expectedSub, signing.issuer, signing.now()), claims);
    const verify = (value, now) => {
      if (scenario.error) throw scenario.error;
      return verifyProbeJwt(value, scenario.jwks ?? signing.publicJwks, signing.expectedSub,
        scenario.wrongIssuer ? "https://wrong.example.invalid" : signing.issuer, now);
    };
    if (scenario.probeCode) assert.throws(() => verify(token, signing.now()), { probeCode: scenario.probeCode });
    const calls = { pool: 0, provider: 0, work: 0 };
    const run = createCandidate({
      pool: { connect() { calls.pool += 1; throw new Error("SQL must not be reached"); } },
      provider: { check() { calls.provider += 1; throw new Error("Provider must not be reached"); } },
      verify, now: signing.now,
    });
    const expectedCode = scenario.status === 401 ? "INVALID_CREDENTIAL" : "AUTHENTICATION_UNAVAILABLE";
    await assert.rejects(run({ token }, () => { calls.work += 1; }),
      { status: scenario.status, code: expectedCode, message: expectedCode });
    assert.deepEqual(calls, { pool: 0, provider: 0, work: 0 });
    assert.deepEqual(networkAttempts, []);
  });
}
