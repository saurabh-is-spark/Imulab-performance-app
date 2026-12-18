import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

const root = process.env.CORE05_CANDIDATE_ROOT;
assert.ok(root, "CORE05_CANDIDATE_ROOT must identify an isolated reviewed candidate archive");
const directory = path.join(root, "imulab-backend/test/core/platform-e1");
const candidatePath = path.join(directory, "boundary-candidate/candidate.mjs");
const reviewedHashes = new Set([
  "7e80c1e69562e06511eeaa075b0903e1cf9b47eff83aafff0e3f8e230033c8a4",
  "a047f8bcc769313ba3641874ac27c7ee1b06c2ef4e176ae781ea9cefc0f7dca9",
]);
assert.ok(reviewedHashes.has(createHash("sha256").update(readFileSync(candidatePath)).digest("hex")),
  "Candidate must match exact 0ead556 or corrected 0efac8b source");
const { networkAttempts } = await import(pathToFileURL(path.join(directory, "boundary-candidate/local-only.mjs")));
const { createCandidate } = await import(pathToFileURL(candidatePath));
const { syntheticFixture } = await import(pathToFileURL(path.join(directory, "fixture.mjs")));
const { verifyProbeJwt } = await import(pathToFileURL(path.join(directory, "probe.mjs")));

for (const [probeCode, jwks] of [["UNKNOWN_KEY", { keys: [] }], ["DEPENDENCY_UNAVAILABLE", { keys: null }]]) {
  test(`QA: real probe verifier ${probeCode} must remain uncertainty503`, async () => {
    const signing = syntheticFixture();
    const token = signing.signToken();
    const verify = (value, now) => verifyProbeJwt(value, jwks, signing.expectedSub, signing.issuer, now);
    assert.deepEqual(verifyProbeJwt(token, signing.publicJwks, signing.expectedSub, signing.issuer, signing.now()), signing.sampleClaims);
    assert.throws(() => verify(token, signing.now()), { probeCode });
    let poolCalls = 0;
    let providerCalls = 0;
    let workCalls = 0;
    const run = createCandidate({
      pool: { connect() { poolCalls += 1; throw new Error("SQL must not be reached"); } },
      provider: { check() { providerCalls += 1; throw new Error("Provider must not be reached"); } },
      verify,
      now: signing.now,
    });
    const error = await run({ token }, () => { workCalls += 1; }).then(
      () => assert.fail("Verifier uncertainty must not authorize work"),
      (failure) => failure,
    );
    assert.deepEqual({ poolCalls, providerCalls, workCalls }, { poolCalls: 0, providerCalls: 0, workCalls: 0 });
    assert.deepEqual(networkAttempts, []);
    assert.deepEqual({ status: error.status, code: error.code }, { status: 503, code: "AUTHENTICATION_UNAVAILABLE" });
  });
}

const additionalCases = [
  { name: "real invalid issuer", wrongIssuer: true, status: 401 },
  { name: "internal verifier failure", failure: new TypeError("QA-private verifier detail"), status: 503 },
  { name: "unknown probe failure", failure: Object.assign(new Error("QA-private verifier detail"), { probeCode: "UNKNOWN_FAILURE" }), status: 503 },
  { name: "wrong error namespace", failure: Object.assign(new Error("QA-private verifier detail"), { code: "INVALID_CREDENTIAL" }), status: 503 },
];

for (const scenario of additionalCases) {
  test(`QA correction: ${scenario.name} maps to safe ${scenario.status}`, async () => {
    const signing = syntheticFixture();
    const controlToken = signing.signToken();
    const verify = (value, now) => verifyProbeJwt(value, signing.publicJwks, signing.expectedSub, signing.issuer, now);
    assert.deepEqual(verify(controlToken, signing.now()), signing.sampleClaims);
    const token = scenario.wrongIssuer ? signing.signToken({ ...signing.sampleClaims, iss: "https://qa-wrong.invalid" }) : controlToken;
    if (scenario.wrongIssuer) assert.throws(() => verify(token, signing.now()), { probeCode: "INVALID_CREDENTIAL" });
    const calls = { pool: 0, provider: 0, work: 0 };
    const run = createCandidate({
      pool: { connect() { calls.pool += 1; throw new Error("SQL must not be reached"); } },
      provider: { check() { calls.provider += 1; throw new Error("Provider must not be reached"); } },
      verify(value, now) {
        if (scenario.failure) throw scenario.failure;
        return verify(value, now);
      },
      now: signing.now,
    });
    const code = scenario.status === 401 ? "INVALID_CREDENTIAL" : "AUTHENTICATION_UNAVAILABLE";
    await assert.rejects(run({ token }, () => { calls.work += 1; }), { status: scenario.status, code, message: code });
    assert.deepEqual(calls, { pool: 0, provider: 0, work: 0 });
    assert.deepEqual(networkAttempts, []);
  });
}
