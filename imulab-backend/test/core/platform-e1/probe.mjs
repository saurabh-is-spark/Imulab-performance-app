import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const frozenCommit = "8b85aeac9c4516fd1c5d944c69f2667056fc67fb";
const credentialCodes = new Set(["bad_jwt", "session_not_found", "user_not_found", "user_banned", "invalid_credentials", "refresh_token_not_found", "refresh_token_already_used"]);
const modes = new Set(["observe", "logout-local", "logout-global", "session-anchor"]);
export const sessionAnchorInventoryWindowMs = 45000;
export const sessionAnchorHookBodySha256 = "52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046";
export const sessionAnchorVerifySqlSha256 = "0456f3ffbcba80065a5078b88ab58fd97bc15e85d3567133c1b925e5cfb6c241";
const uuid = (value) => typeof value === "string" && /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/.test(value);
const reference = /^protected:[a-z][a-z0-9_-]{1,63}$/;
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function manifest() {
  return {
    frozenCommit,
    harnessSha256: digest(readFileSync(new URL("./probe.mjs", import.meta.url))),
    protocolSha256: digest(readFileSync(new URL("../../../../tests/security/platform-e1/protocol.json", import.meta.url))),
  };
}

function failure(code) { return Object.assign(new Error("E1 probe stopped safely."), { probeCode: code }); }

function credentialErrorCode(data, status) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const legacy = Object.hasOwn(data, "error_code");
  const candidate = legacy ? data.error_code : data.code;
  if (!credentialCodes.has(candidate)) return null;
  // Legacy responses put the HTTP status in code; newer responses put the reason there.
  // Conflicting fields must not turn provider uncertainty into a credential denial.
  if (legacy && Object.hasOwn(data, "code") && data.code !== status && data.code !== candidate) return null;
  return candidate;
}

function validConfig(config, bindings, transport) {
  const hashes = manifest();
  if (!config || !modes.has(config.mode) || !["local_injected", "managed_provider"].includes(config.evidenceClass) ||
      config.syntheticOnly !== true || config.environment !== "staging" || typeof config.sourceCommit !== "string" ||
      !/^[a-f0-9]{40}$/.test(config.sourceCommit) ||
      config.harnessSha256 !== hashes.harnessSha256 || config.protocolSha256 !== hashes.protocolSha256 ||
      config.frozenCommit !== frozenCommit || typeof bindings?.resolve !== "function" || typeof transport !== "function") return false;
  if (typeof config.projectRef !== "string" || !/^[a-z0-9]{8,32}$/.test(config.projectRef)) return false;
  if (config.authOrigin !== `https://${config.projectRef}.supabase.co`) return false;
  if (!reference.test(config.publishableKeyRef ?? "") || !reference.test(config.identityARef ?? "") ||
      !reference.test(config.identityBRef ?? "") || new Set([config.publishableKeyRef, config.identityARef, config.identityBRef]).size !== 3) return false;
  const required = ["projectReviewed", "signupDisabled", "dataApiDisabled", "noEmailCanaryPassed", "protectedBindingsReviewed", "fixtureAllowlistReviewed", "cleanupApproved"];
  if (!required.every((name) => config.preflight?.[name] === true)) return false;
  if (config.evidenceClass === "managed_provider" && (config.managedExecutionApproved !== true ||
      !/^[a-f0-9]{64}$/.test(config.approvalRecordSha256 ?? "") || typeof bindings.authorize !== "function")) return false;
  return true;
}

export function verifyProbeJwt(token, jwks, expectedSub, issuer, nowMs) {
  if (typeof token !== "string" || token.length > 16384 || !Number.isFinite(nowMs)) throw failure("INVALID_CREDENTIAL");
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) throw failure("INVALID_CREDENTIAL");
  let header, claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch { throw failure("INVALID_CREDENTIAL"); }
  if (!header || !claims || header.alg !== "ES256" || typeof header.kid !== "string" || header.kid.length > 128 ||
      claims.iss !== issuer || claims.aud !== "authenticated" || claims.sub !== expectedSub ||
      typeof claims.session_id !== "string" || claims.session_id.length < 1 || claims.session_id.length > 128 ||
      claims.role !== "authenticated" || claims.is_anonymous !== false || !["aal1", "aal2"].includes(claims.aal) ||
      !Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp) || claims.exp - claims.iat !== 900 ||
      nowMs >= claims.exp * 1000 || claims.iat * 1000 > nowMs + 30000 ||
      (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || nowMs < claims.nbf * 1000))) throw failure("INVALID_CREDENTIAL");
  if (!Array.isArray(jwks?.keys) || jwks.keys.length > 32) throw failure("DEPENDENCY_UNAVAILABLE");
  const keys = jwks.keys.filter((key) => key?.kid === header.kid);
  if (keys.length === 0) throw failure("UNKNOWN_KEY");
  if (keys.length !== 1 || keys[0].kty !== "EC" || keys[0].crv !== "P-256" ||
      (keys[0].alg !== undefined && keys[0].alg !== "ES256") || (keys[0].use !== undefined && keys[0].use !== "sig")) throw failure("INVALID_CREDENTIAL");
  try {
    const key = createPublicKey({ key: keys[0], format: "jwk" });
    if (!verify("sha256", Buffer.from(`${parts[0]}.${parts[1]}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(parts[2], "base64url"))) throw new Error();
  } catch { throw failure("INVALID_CREDENTIAL"); }
  return claims;
}

function baseReport() {
  return { schemaVersion: "core-e1-observations-v1", status: "BLOCKED", reason: "PROTECTED_CONFIGURATION_REQUIRED",
    ...manifest(), evidenceClass: "blocked", providerVersion: "unknown", managedCalls: 0, transportCalls: 0,
    observations: [], cleanup: { status: "NOT_NEEDED", residualResourceCount: null },
    originalSessionStart: "BLOCKED_UNPROVEN_SUPPORTED_SOURCE", transactionCurrentAuthority: "BLOCKED_NO_APP_ADAPTER",
    applicationStatus: null, applicationChanges: null, core05Accepted: false };
}

export async function runE1Probe({ config, bindings, transport, now = () => Date.now(), inventoryWait, inventoryObserver, signal } = {}) {
  const report = baseReport();
  try { if (!validConfig(config, bindings, transport)) return report; }
  catch { return report; }
  const anchorMode = config.mode === "session-anchor";
  if (anchorMode) {
    const hook = config.sessionAnchorHook;
    if (!hook || hook.schemaVersion !== "core-e1-session-anchor-hook-receipt-v1" || hook.verification !== "post-activation-exact-source-and-acl" ||
        hook.projectRef !== config.projectRef || hook.sourceCommit !== config.sourceCommit || hook.enabled !== true ||
        hook.hookBodySha256 !== sessionAnchorHookBodySha256 || hook.verifySqlSha256 !== sessionAnchorVerifySqlSha256 ||
        !/^[a-f0-9]{64}$/.test(hook.receiptSha256 ?? "") || !/^[a-f0-9]{64}$/.test(hook.evidenceSha256 ?? "") ||
        !Number.isSafeInteger(hook.observedAtMs) || hook.observedAtMs > now() || now() - hook.observedAtMs > 900000) {
      report.reason = "HOOK_VERIFICATION_RECEIPT_REQUIRED";
      return report;
    }
    if ((inventoryWait !== undefined && (config.evidenceClass !== "local_injected" || typeof inventoryWait !== "function")) ||
        (inventoryObserver !== undefined && typeof inventoryObserver !== "function") ||
        (signal !== undefined && !(signal instanceof AbortSignal))) {
      report.reason = "LOCAL_TIMING_ONLY";
      return report;
    }
    report.sessionAnchor = { claim: "imulab_session_started_ms", sourceAuthoritative: false,
      hookReceiptSha256: hook.receiptSha256, hookBodySha256: hook.hookBodySha256, samples: [], refreshStable: false,
      inventoryComparison: "SEPARATE_TL_READ_ONLY_COMPARISON_REQUIRED",
      clockComparisonUse: "DIAGNOSTIC_ONLY_NOT_RUNTIME_AUTHORITY", clockDiagnostics: [] };
  }
  report.evidenceClass = config.evidenceClass;
  report.sourceCommit = config.sourceCommit;
  report.mode = config.mode;
  const sessions = new Map();
  let key, identityA, identityB, jwks;
  let refreshedKeys = false;
  let unreconciledMutation = false;
  const started = performance.now();
  const issuer = `${config.authOrigin}/auth/v1`;

  const call = async (operation, method, route, body, token) => {
    if (anchorMode && signal?.aborted && !operation.startsWith("cleanup-") && !operation.startsWith("current-cleanup-")) throw failure("INVENTORY_WINDOW_INTERRUPTED");
    if (report.transportCalls >= 32) throw failure("REQUEST_BUDGET_EXHAUSTED");
    report.transportCalls += 1;
    if (config.evidenceClass === "managed_provider") report.managedCalls += 1;
    const controller = new AbortController();
    let timer;
    try {
      const response = await Promise.race([
        (async () => {
          const result = await transport(`${issuer}${route}`, { method, redirect: "error", signal: controller.signal,
            headers: { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
            body: body ? JSON.stringify(body) : undefined });
          if (!Number.isInteger(result?.status) || result.status < 200 || result.status > 599) throw new Error();
          const buffer = Buffer.alloc(65536);
          let size = 0;
          const reader = result.body?.getReader();
          try {
            if (reader) while (true) {
              const chunk = await reader.read();
              if (chunk.done) break;
              if (!(chunk.value instanceof Uint8Array) || chunk.value.length > buffer.length - size) throw new Error();
              buffer.set(chunk.value, size);
              size += chunk.value.length;
            }
          } finally { if (reader) { await reader.cancel().catch(() => {}); reader.releaseLock(); } }
          const text = new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size));
          const data = text ? JSON.parse(text) : null;
          const code = credentialErrorCode(data, result.status);
          const retry = result.headers?.get("retry-after");
          return { status: result.status, data, code,
            retryAfter: /^\d{1,4}$/.test(retry ?? "") ? Math.min(3600, Math.max(1, Number(retry))) : null };
        })(),
        new Promise((resolve, reject) => { timer = setTimeout(() => { controller.abort(); reject(failure("DEPENDENCY_UNAVAILABLE")); }, 3000); }),
      ]);
      report.observations.push({ sequence: report.observations.length + 1, operation, providerStatus: response.status,
        elapsedMs: Math.round(performance.now() - started),
        safeCode: response.code ?? (response.status >= 400 ? "provider_error" : null), retryAfter: response.retryAfter });
      return response;
    } catch {
      report.observations.push({ sequence: report.observations.length + 1, operation, providerStatus: null,
        elapsedMs: Math.round(performance.now() - started), safeCode: "dependency_unavailable", retryAfter: null });
      throw failure("DEPENDENCY_UNAVAILABLE");
    } finally { clearTimeout(timer); controller.abort(); }
  };

  const requireSuccess = (response) => {
    if (response.status >= 200 && response.status < 300) return response.data;
    throw failure(response.code && [400, 401, 403, 422].includes(response.status) ? "INVALID_CREDENTIAL" : "DEPENDENCY_UNAVAILABLE");
  };
  const current = async (label, session, shouldAccept = true) => {
    const response = await call(`current-${label}`, "GET", "/user", undefined, session.access);
    if (shouldAccept) {
      const user = requireSuccess(response);
      if (!user || user.id !== session.claims.sub || user.is_anonymous !== false) throw failure("DEPENDENCY_UNAVAILABLE");
    } else if (response.code !== "session_not_found" || ![400, 401, 403, 422].includes(response.status)) {
      throw failure(response.status >= 200 && response.status < 300 ? "EXPECTED_REVOCATION_NOT_OBSERVED" : "DEPENDENCY_UNAVAILABLE");
    }
  };
  const parseSession = async (response, expectedSub) => {
    const data = requireSuccess(response);
    if (typeof data?.refresh_token !== "string" || data.refresh_token.length < 1 || data.refresh_token.length > 16384 || data.user?.id !== expectedSub) throw failure("DEPENDENCY_UNAVAILABLE");
    let claims;
    try { claims = verifyProbeJwt(data.access_token, jwks, expectedSub, issuer, now()); }
    catch (error) {
      if (error.probeCode !== "UNKNOWN_KEY" || refreshedKeys) throw error;
      refreshedKeys = true;
      jwks = requireSuccess(await call("jwks-refresh", "GET", "/.well-known/jwks.json"));
      claims = verifyProbeJwt(data.access_token, jwks, expectedSub, issuer, now());
    }
    return { access: data.access_token, refresh: data.refresh_token, claims };
  };
  const recordAnchor = (alias, session, original) => {
    if (!anchorMode) return;
    const claims = session.claims;
    const originalMilliseconds = claims.imulab_session_started_ms;
    let failureSubtype;
    if (!uuid(claims.sub) || !uuid(claims.session_id)) {
      unreconciledMutation = true;
      failureSubtype = "SUBJECT_SESSION_FORMAT";
    } else if (!Number.isSafeInteger(originalMilliseconds)) {
      failureSubtype = Object.hasOwn(claims, "imulab_session_started_ms") ? "NON_SAFE_INTEGER" : "MISSING_CLAIM";
    } else if (originalMilliseconds < 0) failureSubtype = "NEGATIVE";
    if (failureSubtype) {
      report.sessionAnchor.failureSubtype = failureSubtype;
      throw failure("SESSION_ANCHOR_INVALID");
    }
    // This collector grants no application authority. Same-database source
    // validity still requires the separately bound inventory comparison.
    const validatorMilliseconds = now();
    const issuanceSecondEndMilliseconds = claims.iat * 1000 + 999;
    const disagreements = [];
    if (originalMilliseconds > validatorMilliseconds) disagreements.push("AFTER_VALIDATOR_CLOCK");
    if (originalMilliseconds > issuanceSecondEndMilliseconds) disagreements.push("AFTER_ISSUANCE_SECOND");
    if (disagreements.length) report.sessionAnchor.clockDiagnostics.push({ alias, disagreements,
      originalMilliseconds, validatorMilliseconds, issuanceSecondEndMilliseconds });
    if (original && (claims.sub !== original.claims.sub || claims.session_id !== original.claims.session_id ||
        originalMilliseconds !== original.claims.imulab_session_started_ms)) throw failure("SESSION_ANCHOR_CHANGED");
    report.sessionAnchor.samples.push({ alias, subjectSha256: digest(claims.sub.toLowerCase()),
      sessionSha256: digest(claims.session_id.toLowerCase()), originalMilliseconds });
  };
  const inventoryWindow = async () => {
    const openedAtMs = now();
    report.inventoryWindow = { durationMs: sessionAnchorInventoryWindowMs, openedAtMs,
      scheduledCloseAtMs: openedAtMs + sessionAnchorInventoryWindowMs, closedAtMs: null, status: "OPEN" };
    let timer;
    let abort;
    try {
      if (signal?.aborted) throw failure("INVENTORY_WINDOW_INTERRUPTED");
      const bounded = new Promise((resolve, reject) => {
        timer = setTimeout(resolve, sessionAnchorInventoryWindowMs);
        abort = () => reject(failure("INVENTORY_WINDOW_INTERRUPTED"));
        signal?.addEventListener("abort", abort, { once: true });
      });
      // A synchronous observer can fail or trigger cancellation before the await below.
      bounded.catch(() => {});
      // Notify only after the real window starts. No claims or credentials leave this boundary.
      if (inventoryObserver?.(Object.freeze({ openedAtMs,
        scheduledCloseAtMs: openedAtMs + sessionAnchorInventoryWindowMs })) !== undefined) {
        throw failure("INVENTORY_WINDOW_INTERRUPTED");
      }
      await Promise.race([bounded, ...(inventoryWait ? [Promise.resolve().then(() => inventoryWait(sessionAnchorInventoryWindowMs, signal))] : [])]);
      if (signal?.aborted) throw failure("INVENTORY_WINDOW_INTERRUPTED");
      report.inventoryWindow.status = "COMPLETED";
    } catch {
      report.inventoryWindow.status = "INTERRUPTED";
      throw failure("INVENTORY_WINDOW_INTERRUPTED");
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      report.inventoryWindow.closedAtMs = now();
    }
  };

  try {
    if (config.evidenceClass === "managed_provider" && await bindings.authorize({ ...manifest(), sourceCommit: config.sourceCommit,
      approvalRecordSha256: config.approvalRecordSha256, mode: config.mode, projectRef: config.projectRef }) !== true) throw failure("MANAGED_RELEASE_REQUIRED");
    key = await bindings.resolve(config.publishableKeyRef);
    identityA = await bindings.resolve(config.identityARef);
    identityB = await bindings.resolve(config.identityBRef);
    if (typeof key !== "string" || !/^sb_publishable_[A-Za-z0-9_-]{8,512}$/.test(key)) throw failure("PROTECTED_BINDING_INVALID");
    for (const identity of [identityA, identityB]) {
      if (!identity || Object.keys(identity).sort().join(",") !== "email,expectedSub,password" ||
          typeof identity.email !== "string" || identity.email.length > 254 || !identity.email.includes("@") ||
          typeof identity.password !== "string" || identity.password.length < 12 || identity.password.length > 1024 ||
          !/^[a-f0-9-]{36}$/.test(identity.expectedSub ?? "")) throw failure("PROTECTED_BINDING_INVALID");
    }
    if (identityA.expectedSub === identityB.expectedSub || identityA.email === identityB.email) throw failure("FIXTURE_ISOLATION_REQUIRED");
    jwks = requireSuccess(await call("jwks", "GET", "/.well-known/jwks.json"));
    if (!Array.isArray(jwks?.keys) || jwks.keys.length > 32) throw failure("DEPENDENCY_UNAVAILABLE");
    for (const [alias, identity] of [["A1", identityA], ["A2", identityA], ["B1", identityB]]) {
      unreconciledMutation = true;
      const session = await parseSession(await call(`login-${alias}`, "POST", "/token?grant_type=password", { email: identity.email, password: identity.password }), identity.expectedSub);
      sessions.set(alias, session);
      unreconciledMutation = false;
      recordAnchor(alias, session);
      await current(alias, session);
    }
    const original = sessions.get("A1");
    if (original.claims.session_id === sessions.get("A2").claims.session_id) throw failure("DEVICE_ISOLATION_NOT_OBSERVED");
    if (anchorMode && new Set([...sessions.values()].map((session) => session.claims.session_id.toLowerCase())).size !== 3) throw failure("SESSION_BINDING_CHANGED");
    unreconciledMutation = true;
    const refreshed = await parseSession(await call("refresh-A1", "POST", "/token?grant_type=refresh_token", { refresh_token: original.refresh }), identityA.expectedSub);
    if (refreshed.claims.session_id !== original.claims.session_id) throw failure("SESSION_BINDING_CHANGED");
    sessions.set("A1", refreshed);
    unreconciledMutation = false;
    recordAnchor("A1-refreshed", refreshed, original);
    await current("A1-refreshed", refreshed);
    await current("A1-original", original);
    report.refresh = { subjectStable: true, sessionStable: true, twoDevicesDistinct: true,
      refreshTokenChanged: original.refresh !== refreshed.refresh,
      amrUnchanged: Array.isArray(original.claims.amr) && Array.isArray(refreshed.claims.amr)
        ? JSON.stringify(original.claims.amr) === JSON.stringify(refreshed.claims.amr) : null,
      amrIsTrustedOriginalStart: false };
    if (anchorMode) {
      report.sessionAnchor.refreshStable = true;
      await inventoryWindow();
      report.originalSessionStart = "SIGNED_CLAIM_OBSERVED_NOT_INVENTORY_VERIFIED";
    }
    if (config.mode === "logout-local" || config.mode === "logout-global") {
      const scope = config.mode === "logout-local" ? "local" : "global";
      requireSuccess(await call(`logout-${scope}`, "POST", `/logout?scope=${scope}`, undefined, refreshed.access));
      await current("A1-original-after-logout", original, false);
      await current("A1-refreshed-after-logout", refreshed, false);
      await current("A2-after-logout", sessions.get("A2"), scope === "local");
      await current("B1-after-logout", sessions.get("B1"));
      // A negative probe can unexpectedly mutate provider state. Keep it unresolved until definite rejection.
      unreconciledMutation = true;
      const revokedRefresh = await call("refresh-A1-after-logout", "POST", "/token?grant_type=refresh_token", { refresh_token: refreshed.refresh });
      if (!revokedRefresh.code || ![400, 401, 403, 422].includes(revokedRefresh.status)) throw failure(revokedRefresh.status < 300 ? "EXPECTED_REVOCATION_NOT_OBSERVED" : "DEPENDENCY_UNAVAILABLE");
      unreconciledMutation = false;
      report.logout = { scope, originalTokenDeniedOnline: true, refreshedTokenDeniedOnline: true,
        otherDevicePreserved: scope === "local", otherIdentityPreserved: true, refreshDenied: true,
        signatureMayRemainValid: Boolean(verifyProbeJwt(original.access, jwks, identityA.expectedSub, issuer, now())) };
    }
    report.status = "OBSERVED_NOT_ACCEPTED";
    report.reason = anchorMode ? "SESSION_ANCHOR_OBSERVATIONS_ONLY" : "API_OBSERVATIONS_ONLY";
  } catch (error) {
    const safe = new Set(["DEPENDENCY_UNAVAILABLE", "INVALID_CREDENTIAL", "UNKNOWN_KEY", "MANAGED_RELEASE_REQUIRED", "PROTECTED_BINDING_INVALID", "FIXTURE_ISOLATION_REQUIRED", "DEVICE_ISOLATION_NOT_OBSERVED", "SESSION_BINDING_CHANGED", "EXPECTED_REVOCATION_NOT_OBSERVED", "REQUEST_BUDGET_EXHAUSTED", "SESSION_ANCHOR_INVALID", "SESSION_ANCHOR_CHANGED", "INVENTORY_WINDOW_INTERRUPTED"]);
    report.reason = safe.has(error?.probeCode) ? error.probeCode : "DEPENDENCY_UNAVAILABLE";
  } finally {
    if (sessions.size) {
      let complete = true;
      for (const [alias, session] of sessions) {
        try {
          const response = await call(`cleanup-${alias}`, "POST", "/logout?scope=local", undefined, session.access);
          if (response.status !== 204 && !(response.code === "session_not_found" && [400, 401, 403, 422].includes(response.status))) complete = false;
          await current(`cleanup-${alias}`, session, false);
        } catch { complete = false; }
      }
      report.cleanup.status = complete && !unreconciledMutation ? "ACKNOWLEDGED_NOT_INVENTORIED" : "OPERATOR_RECONCILIATION_REQUIRED";
      if (!complete && report.status === "OBSERVED_NOT_ACCEPTED") { report.status = "BLOCKED"; report.reason = "CLEANUP_UNCERTAIN"; }
    }
    if (unreconciledMutation) report.cleanup.status = "OPERATOR_RECONCILIATION_REQUIRED";
    sessions.clear();
    key = identityA = identityB = jwks = undefined;
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(`${JSON.stringify(await runE1Probe())}\n`);
  process.exitCode = 2;
}
