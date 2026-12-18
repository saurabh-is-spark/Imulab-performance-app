import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { manifest, sessionAnchorHookBodySha256, sessionAnchorVerifySqlSha256, sessionAnchorInventoryWindowMs } from "./probe.mjs";

export function syntheticFixture(mode = "observe", intercept) {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const publicJwks = { keys: [{ ...publicKey.export({ format: "jwk" }), kid: "synthetic-key", alg: "ES256", use: "sig" }] };
  const projectRef = "synthetice1";
  const authOrigin = `https://${projectRef}.supabase.co`;
  const issuer = `${authOrigin}/auth/v1`;
  const identityA = { email: "a@example.invalid", password: `SYNTHETIC_${randomUUID()}`, expectedSub: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
  const identityB = { email: "b@example.invalid", password: `SYNTHETIC_${randomUUID()}`, expectedSub: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };
  const key = `sb_publishable_SYNTHETIC_${randomUUID().replaceAll("-", "")}`;
  let clock = 1900000000000;
  let calls = 0;
  const sessions = new Map();
  const refreshes = new Map();
  const secrets = [identityA.password, identityB.password, key];
  const config = { ...manifest(), sourceCommit: "7a38992d20b3060d0cd09ad97bbcf1eec5d5398f", mode,
    evidenceClass: "local_injected", environment: "staging", syntheticOnly: true, projectRef, authOrigin,
    publishableKeyRef: "protected:public-key", identityARef: "protected:identity-a", identityBRef: "protected:identity-b",
    preflight: { projectReviewed: true, signupDisabled: true, dataApiDisabled: true, noEmailCanaryPassed: true,
      protectedBindingsReviewed: true, fixtureAllowlistReviewed: true, cleanupApproved: true } };
  const bindings = { resolve: async (ref) => ({ "protected:public-key": key, "protected:identity-a": identityA, "protected:identity-b": identityB })[ref] };
  if (mode === "session-anchor") config.sessionAnchorHook = {
    schemaVersion: "core-e1-session-anchor-hook-receipt-v1", projectRef, sourceCommit: config.sourceCommit,
    observedAtMs: clock, enabled: true, verification: "post-activation-exact-source-and-acl",
    hookBodySha256: sessionAnchorHookBodySha256, verifySqlSha256: sessionAnchorVerifySqlSha256,
    receiptSha256: "d".repeat(64), evidenceSha256: "e".repeat(64),
  };
  const sampleClaims = { iss: issuer, aud: "authenticated", sub: identityA.expectedSub, session_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    role: "authenticated", is_anonymous: false, aal: "aal1", iat: clock / 1000, exp: clock / 1000 + 900 };
  const signToken = (claims = sampleClaims, header = {}) => {
    const head = Buffer.from(JSON.stringify({ alg: "ES256", kid: "synthetic-key", ...header })).toString("base64url");
    const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
    const signature = sign("sha256", Buffer.from(`${head}.${body}`), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
    const token = `${head}.${body}.${signature}`;
    secrets.push(token);
    return token;
  };
  const response = (status, body) => new Response(body === null ? null : JSON.stringify(body), { status });
  const tokenFor = (session) => {
    const access = signToken({ ...sampleClaims, sub: session.subject, session_id: session.id, iat: clock / 1000, exp: clock / 1000 + 900,
      amr: [{ method: "password", timestamp: session.started / 1000 }],
      ...(mode === "session-anchor" ? { imulab_session_started_ms: session.started } : {}) });
    const refresh = randomUUID();
    secrets.push(refresh);
    refreshes.set(refresh, session.id);
    return response(200, { access_token: access, refresh_token: refresh, user: { id: session.subject, is_anonymous: false } });
  };
  const transport = async (url, options) => {
    calls += 1;
    clock += 1000;
    const overridden = await intercept?.({ url, options, calls });
    if (overridden) return overridden;
    if (!url.startsWith(`${issuer}/`) || options.redirect !== "error" || options.headers.apikey !== key) throw new Error("Synthetic fixed-origin check failed.");
    if (url === `${issuer}/.well-known/jwks.json`) return response(200, publicJwks);
    if (url === `${issuer}/token?grant_type=password`) {
      const input = JSON.parse(options.body);
      const identity = [identityA, identityB].find((candidate) => candidate.email === input.email && candidate.password === input.password);
      if (!identity) return response(400, { code: "invalid_credentials" });
      const session = { id: randomUUID(), subject: identity.expectedSub, started: clock, active: true };
      sessions.set(session.id, session);
      return tokenFor(session);
    }
    if (url === `${issuer}/token?grant_type=refresh_token`) {
      const input = JSON.parse(options.body);
      const session = sessions.get(refreshes.get(input.refresh_token));
      if (!session?.active) return response(400, { code: "refresh_token_not_found" });
      refreshes.delete(input.refresh_token);
      return tokenFor(session);
    }
    const token = options.headers.Authorization?.slice(7);
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    const session = sessions.get(claims.session_id);
    if (!session?.active) return response(401, { code: "session_not_found", msg: secrets[0] });
    if (url === `${issuer}/user`) return response(200, { id: session.subject, is_anonymous: false, last_sign_in_at: secrets[0] });
    if (url === `${issuer}/logout?scope=local`) { session.active = false; return response(204, null); }
    if (url === `${issuer}/logout?scope=global`) {
      for (const stored of sessions.values()) if (stored.subject === session.subject) stored.active = false;
      return response(204, null);
    }
    throw new Error("Unapproved synthetic endpoint.");
  };
  return { config, bindings, transport, now: () => clock, publicJwks, sampleClaims, signToken, issuer,
    ...(mode === "session-anchor" ? { inventoryWait: async (duration) => {
      if (duration !== sessionAnchorInventoryWindowMs) throw new Error("Unexpected synthetic inventory window");
      clock += duration;
    } } : {}),
    expectedSub: identityA.expectedSub, secrets, calls: () => calls,
    residual: () => [...sessions.values()].filter((session) => session.active).length };
}
