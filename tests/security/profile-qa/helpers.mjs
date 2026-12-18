// Shared helpers for the independent QA probes. Reuses the builder's HTTP/PostgreSQL fixtures unchanged.
// Run from imulab-backend (see README.txt in this folder). Real PostgreSQL on a private socket, synthetic provider.
import { randomUUID } from "node:crypto";
import { networkAttempts } from "../../../imulab-backend/test/core/sessions/http-local-only.mjs";
import { httpFixture } from "../../../imulab-backend/test/core/sessions/application-http-fixture.mjs";

export { networkAttempts, httpFixture, randomUUID };

export const profile = (patch = {}) => ({ dateOfBirthIso: "1994-03-12", primarySport: "running", heightCm: 171,
  goals: ["endurance"], mainIssues: [], ...patch });
export const saveBody = (expectedVersion, patch = {}, idempotencyKey) => JSON.stringify({
  expectedVersion, profile: profile(patch), ...(idempotencyKey ? { idempotencyKey } : {}) });

export async function grant(store, who, ...capabilities) {
  for (const capability of capabilities) {
    await store.admin.query("INSERT INTO imulab_private.identity_capabilities VALUES ('synthetic',$1,$2)", [who, capability]);
  }
}

/** Creates athlete B (own user row, bootstrap, session) and returns B's access token. */
export async function addAthleteB(store, input) {
  const subject = randomUUID(); const approvalId = randomUUID();
  await store.admin.query("INSERT INTO imulab_private.users(environment,id,data) VALUES ('synthetic','principal-b',$1)",
    [{ id: "principal-b", name: "Synthetic B" }]);
  await store.admin.query(`INSERT INTO imulab_private.identity_bootstraps
    (environment,id,subject_id,issuer,external_subject,client_id,role,approved_by,approved_at)
    VALUES ('synthetic',$1,'principal-b',$2,$3,'client-b','client','synthetic-approver',clock_timestamp())`,
  [approvalId, store.source.issuer, subject]);
  await store.bootstrap().bind({ approvalId, requestId: randomUUID() });
  return store.token(input.started, { sub: subject, session_id: randomUUID() });
}

export const profileRows = async store => (await store.admin.query(
  "SELECT id, revision, data FROM imulab_private.athlete_profiles ORDER BY id")).rows;

/** Opens the app with /profile enabled, activates both sessions, grants both athletes read and write. */
export async function twoAthletes(fixture) {
  const store = fixture.store;
  const input = await fixture.reset();
  const tokenA = input.request.token;
  const tokenB = await addAthleteB(store, input);
  await grant(store, "principal-a", "profile.read", "profile.write");
  await grant(store, "principal-b", "profile.read", "profile.write");
  const app = await fixture.open({ profile: { collection: "athleteProfiles" } });
  for (const token of [tokenA, tokenB]) {
    const activated = await app.request({ method: "POST", token, body: "{}" });
    if (activated.status !== 200) throw new Error(`activation failed ${activated.status} ${activated.text}`);
  }
  return { input, app, tokenA, tokenB };
}
