import { sessionDeadline } from "../../../../src/auth/sessionClock.mjs";
import { fail, code, uuid } from "./policy.mjs";

export function cleanupDecision({ verified, logoutAttempted, snapshot }) {
  if (!verified || !snapshot || logoutAttempted) return "RECONCILE_ONLY";
  return snapshot.session === null ? "PROVIDER_ONLY" : snapshot.session.revoked ? "RECONCILE_ONLY" : "APPLICATION_LOGOUT_ONCE";
}

export async function runSchedule(dependencies, signal, cleanupSignal) {
  const { login, verify, sample, open, signOut, providerCheck, subjectId, externalSubject } = dependencies;
  let token; let claims; let app; let logoutAttempted = false;
  const evidence = { signedAnchor: null, projections: [], logout: null, denial: false, cleanup: "NOT_STARTED", failure: null };
  try {
    token = await login(signal);
    const verified = await verify(token, signal);
    if (verified.sub !== externalSubject || !uuid(verified.session_id) || !Number.isSafeInteger(verified.imulab_session_started_ms) ||
        verified.imulab_session_started_ms < 0 || !Number.isSafeInteger(verified.exp * 1000)) fail("PROOF_FAILED");
    claims = verified;
    evidence.signedAnchor = { sessionId: claims.session_id, startedAtMs: claims.imulab_session_started_ms, tokenExpiresAtMs: claims.exp * 1000 };
    app = await open();
    for (const method of ["POST", "GET", "GET"]) {
      if (evidence.projections.length === 2) { await app.close(); app = undefined; app = await open(); }
      const before = await sample(claims.session_id, signal);
      if ((method === "POST") !== (before.session === null) || before.session?.revoked ||
          before.session && before.session.started !== evidence.signedAnchor.startedAtMs) fail("PROOF_FAILED");
      const activity = before.session?.activity ?? evidence.signedAnchor.startedAtMs;
      const deadline = sessionDeadline({ startedAtMs: evidence.signedAnchor.startedAtMs, lastActivityAtMs: activity, tokenExpiresAtMs: claims.exp * 1000 });
      if (before.now >= deadline || activity > before.now) fail("PROOF_FAILED");
      const response = await app.request(method, "/auth/session", token, signal);
      const expected = { user: { id: subjectId, role: "client", displayName: "", capabilities: [] }, expiresAt: new Date(deadline).toISOString() };
      if (response.status !== 200 || JSON.stringify(response.body) !== JSON.stringify(expected)) fail("PROOF_FAILED");
      const after = await sample(claims.session_id, signal);
      if (!after.session || after.session.revoked || after.session.started !== evidence.signedAnchor.startedAtMs || after.session.activity < activity) fail("PROOF_FAILED");
      evidence.projections.push({ beforeNow: before.now, beforeActivity: activity, expectedExpiry: deadline,
        receivedExpiry: Date.parse(response.body.expiresAt), durableAnchor: after.session.started, durableActivity: after.session.activity });
    }
    logoutAttempted = true;
    const logout = await app.request("POST", "/auth/logout", token, signal);
    if (logout.status !== 200 || logout.body?.revoked !== true || logout.body.cleanup !== "succeeded") fail("RECONCILIATION_REQUIRED");
    evidence.logout = "LOCAL_COMMIT_AND_PROVIDER_CLEANUP_REPORTED";
    if (!(await sample(claims.session_id, signal)).session?.revoked) fail("PROOF_FAILED");
    const denied = await app.request("GET", "/auth/session", token, signal);
    if (denied.status !== 401 || denied.body?.error?.code !== "INVALID_CREDENTIAL") fail("PROOF_FAILED");
    evidence.denial = true; evidence.cleanup = "PROVIDER_LOGOUT_OBSERVED_INDEPENDENT_INVENTORY_REQUIRED";
  } catch (error) {
    evidence.failure = code(error);
    let observed;
    if (claims) try { observed = await sample(claims.session_id, cleanupSignal); } catch {}
    const decision = cleanupDecision({ verified: Boolean(claims), logoutAttempted, snapshot: observed });
    evidence.cleanup = "RECONCILIATION_REQUIRED";
    try {
      if (decision === "APPLICATION_LOGOUT_ONCE") {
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
