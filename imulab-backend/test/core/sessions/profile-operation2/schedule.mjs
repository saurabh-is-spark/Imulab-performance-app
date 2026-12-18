import { randomUUID } from "node:crypto";
import { sessionDeadline } from "../../../../src/auth/sessionClock.mjs";
import { fail, code, uuid, capabilities } from "./policy.mjs";

// The exact order of checks each athlete must complete. The receipt is refused unless it matches, so a skipped step cannot read as success.
export const expectedSteps = Object.freeze({
  a: Object.freeze(["READ_BASELINE", "SAVE", "REOPEN_READ", "REPLAY_SAME_RESULT", "STALE_REFUSED", "LOGOUT", "FORMER_TOKEN_REFUSED"]),
  b: Object.freeze(["READ_BASELINE", "SAVE", "READ_OWN", "QUERY_SELECTOR_REFUSED", "BODY_SELECTOR_REFUSED", "ROW_POLICY_HIDES_OTHER", "OTHER_UNCHANGED", "LOGOUT", "FORMER_TOKEN_REFUSED"]),
});

export function cleanupDecision({ verified, logoutAttempted, snapshot }) {
  if (!verified || !snapshot || logoutAttempted) return "RECONCILE_ONLY";
  return snapshot.session === null ? "PROVIDER_ONLY" : snapshot.session.revoked ? "RECONCILE_ONLY" : "APPLICATION_LOGOUT_ONCE";
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const canonical = value => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
export const sameContent = (left, right) => same(canonical(left), canonical(right));

async function runAthlete(key, dependencies, signal, cleanupSignal, shared) {
  const { login, verify, sample, open, signOut, providerCheck, peek, keys = randomUUID } = dependencies;
  const { subjectId, externalSubject, profile, baseVersion } = dependencies[key];
  let token; let claims; let app; let logoutAttempted = false;
  const evidence = { signedAnchor: null, projections: [], steps: [], cleanup: "NOT_STARTED", failure: null };
  const step = name => evidence.steps.push(name);
  const expect = (response, status, errorCode) => {
    if (response.status !== status || errorCode && response.body?.error?.code !== errorCode) fail("PROOF_FAILED");
    return response.body;
  };
  const project = async method => {
    const before = await sample(subjectId, claims.session_id, signal);
    if ((method === "POST") !== (before.session === null) || before.session?.revoked ||
        before.session && before.session.started !== evidence.signedAnchor.startedAtMs) fail("PROOF_FAILED");
    const activity = before.session?.activity ?? evidence.signedAnchor.startedAtMs;
    const deadline = sessionDeadline({ startedAtMs: evidence.signedAnchor.startedAtMs, lastActivityAtMs: activity, tokenExpiresAtMs: claims.exp * 1000 });
    if (before.now >= deadline || activity > before.now) fail("PROOF_FAILED");
    const response = await app.request(method, "/auth/session", token, signal);
    const body = response.body;
    if (response.status !== 200 || !sameContent(body, { user: { id: subjectId, role: "client", displayName: "",
      capabilities: [...(body?.user?.capabilities ?? [])] }, expiresAt: new Date(deadline).toISOString() }) ||
      !same([...body.user.capabilities].sort(), [...capabilities])) fail("PROOF_FAILED");
    const after = await sample(subjectId, claims.session_id, signal);
    if (!after.session || after.session.revoked || after.session.started !== evidence.signedAnchor.startedAtMs || after.session.activity < activity) fail("PROOF_FAILED");
    evidence.projections.push({ beforeNow: before.now, beforeActivity: activity, expectedExpiry: deadline,
      receivedExpiry: Date.parse(body.expiresAt), durableAnchor: after.session.started, durableActivity: after.session.activity });
  };
  const put = (body, path = "/profile") => app.request("PUT", path, token, signal, body);
  try {
    token = await login(key, signal);
    const verified = await verify(subjectId, token, signal);
    if (verified.sub !== externalSubject || !uuid(verified.session_id) || !Number.isSafeInteger(verified.imulab_session_started_ms) ||
        verified.imulab_session_started_ms < 0 || !Number.isSafeInteger(verified.exp * 1000)) fail("PROOF_FAILED");
    claims = verified;
    evidence.signedAnchor = { sessionId: claims.session_id, startedAtMs: claims.imulab_session_started_ms, tokenExpiresAtMs: claims.exp * 1000 };
    app = await open();
    await project("POST");

    const initial = expect(await app.request("GET", "/profile", token, signal), 200);
    if (initial.version !== baseVersion || baseVersion === 0 && (initial.profile !== null || initial.updatedAt !== null) ||
        baseVersion > 0 && !initial.profile?.notes?.startsWith(profile.notes.split(", run ")[0])) fail("PROOF_FAILED");
    step("READ_BASELINE");

    const key1 = keys();
    const saveBody = { expectedVersion: baseVersion, profile, idempotencyKey: key1 };
    const saved = expect(await put(saveBody), 200);
    if (saved.version !== baseVersion + 1 || !sameContent(saved.profile, profile) || !Number.isFinite(Date.parse(saved.updatedAt))) fail("PROOF_FAILED");
    step("SAVE");

    if (key === "a") {
      await app.close(); app = undefined; app = await open();
      await project("GET");
      if (!sameContent(expect(await app.request("GET", "/profile", token, signal), 200), saved)) fail("PROOF_FAILED");
      step("REOPEN_READ");
      if (!sameContent(expect(await put(saveBody), 200), saved)) fail("PROOF_FAILED");
      step("REPLAY_SAME_RESULT");
      expect(await put({ expectedVersion: baseVersion, profile: { ...profile, notes: `${profile.notes} Stale.` }, idempotencyKey: keys() }), 409, "STALE_REVISION");
      step("STALE_REFUSED");
      shared.a = saved;
    } else {
      if (!sameContent(expect(await app.request("GET", "/profile", token, signal), 200), saved)) fail("PROOF_FAILED");
      step("READ_OWN");
      const other = dependencies.a.subjectId;
      expect(await app.request("GET", `/profile?clientId=${encodeURIComponent(other)}`, token, signal), 401, "INVALID_CREDENTIAL");
      step("QUERY_SELECTOR_REFUSED");
      expect(await put({ expectedVersion: saved.version, profile: { ...profile, clientId: other }, idempotencyKey: keys() }), 400, "VALIDATION_FAILED");
      expect(await put({ expectedVersion: saved.version, profile, clientId: other, idempotencyKey: keys() }), 400, "VALIDATION_FAILED");
      step("BODY_SELECTOR_REFUSED");
      if ((await peek(subjectId, other, signal)) !== null) fail("PROOF_FAILED");
      step("ROW_POLICY_HIDES_OTHER");
      const stored = await peek(other, other, signal);
      if (!shared.a || stored?.revision !== shared.a.version || !sameContent(stored.profile, shared.a.profile)) fail("PROOF_FAILED");
      step("OTHER_UNCHANGED");
    }

    logoutAttempted = true;
    const logout = await app.request("POST", "/auth/logout", token, signal);
    if (logout.status !== 200 || logout.body?.revoked !== true || logout.body.cleanup !== "succeeded") fail("RECONCILIATION_REQUIRED");
    if (!(await sample(subjectId, claims.session_id, signal)).session?.revoked) fail("PROOF_FAILED");
    step("LOGOUT");
    expect(await app.request("GET", "/profile", token, signal), 401, "INVALID_CREDENTIAL");
    step("FORMER_TOKEN_REFUSED");
    evidence.cleanup = "PROVIDER_LOGOUT_OBSERVED_INDEPENDENT_INVENTORY_REQUIRED";
  } catch (error) {
    evidence.failure = code(error);
    let observed;
    if (claims) try { observed = await sample(subjectId, claims.session_id, cleanupSignal); } catch {}
    const decision = cleanupDecision({ verified: Boolean(claims), logoutAttempted, snapshot: observed });
    evidence.cleanup = "RECONCILIATION_REQUIRED";
    try {
      if (token && !claims) {
        // The likeliest cause is the hook not being enabled. The token came straight from the provider over verified TLS, so ending that one session is safe.
        if ((await signOut(token, cleanupSignal))?.status === "succeeded" && (await providerCheck(token, cleanupSignal))?.status === "invalid") evidence.cleanup = "UNVERIFIED_LOGIN_SIGNED_OUT";
      } else if (decision === "APPLICATION_LOGOUT_ONCE") {
        app ??= await open(); logoutAttempted = true;
        const response = await app.request("POST", "/auth/logout", token, cleanupSignal);
        if (response.status === 200 && response.body?.revoked === true && response.body.cleanup === "succeeded") evidence.cleanup = "FAILURE_LOGOUT_OBSERVED";
      } else if (decision === "PROVIDER_ONLY") {
        if ((await signOut(token, cleanupSignal))?.status === "succeeded" && (await providerCheck(token, cleanupSignal))?.status === "invalid") evidence.cleanup = "ABSENT_APPLICATION_PROVIDER_DENIAL_OBSERVED";
      }
    } catch {}
  } finally {
    try { await app?.close(); } catch { evidence.failure ??= "CLEANUP_REQUIRED"; }
    token = undefined;
  }
  return evidence;
}

/** Athlete A runs first and finishes before B signs in. A failure in A means B never starts, so no second password is ever sent. */
export async function runSchedule(dependencies, signal, cleanupSignal) {
  const shared = {};
  const a = await runAthlete("a", dependencies, signal, cleanupSignal, shared);
  const b = a.failure ? null : await runAthlete("b", dependencies, signal, cleanupSignal, shared);
  return { a, b, failure: a.failure ?? b?.failure ?? null };
}
