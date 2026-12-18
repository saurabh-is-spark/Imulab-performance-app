import crypto from "node:crypto";
import { GARMIN_UNAVAILABLE_REASON } from "./wearables/garminReadiness.mjs";

function nowIso() {
  return new Date().toISOString();
}

function plusMinutesIso(minutes) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function syncKey(clientId, provider) {
  return `${clientId}:${provider}`;
}

function makeId(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
}

export const inMemoryDb = {
  oauthStates: new Map(),
  accountLinksByClientId: new Map(),
  accountLinksByGarminUserId: new Map(),
  syncStatuses: new Map(),
  cycleSummaryByClientId: new Map(),
  rawEvents: [],
  queue: [],
};

function toPositiveInteger(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  const integer = Math.floor(parsed);
  if (integer <= 0) return undefined;
  return integer;
}

function toIsoDate(value) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().slice(0, 10);
}

function toIsoDateFromSeconds(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return new Date(parsed * 1000).toISOString().slice(0, 10);
}

function utcDayDifference(fromIsoDate, toDate) {
  const [year, month, day] = fromIsoDate.split("-").map((entry) => Number(entry));
  if (!year || !month || !day) return undefined;
  const fromUtc = Date.UTC(year, month - 1, day);
  const toUtc = Date.UTC(
    toDate.getUTCFullYear(),
    toDate.getUTCMonth(),
    toDate.getUTCDate()
  );
  return Math.floor((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

function inferCurrentCycleDay(lastPeriodStartDate, cycleLengthDays) {
  if (!lastPeriodStartDate || !cycleLengthDays) return undefined;
  const diffDays = utcDayDifference(lastPeriodStartDate, new Date());
  if (typeof diffDays !== "number" || diffDays < 0) return undefined;
  return (diffDays % cycleLengthDays) + 1;
}

function extractGarminCyclePatchFromPayload(summaryType, payload) {
  if (summaryType !== "mct" || !payload || typeof payload !== "object") return null;

  const cycleLengthDays =
    toPositiveInteger(payload.cycleLengthDays) ??
    toPositiveInteger(payload.cycleLength) ??
    toPositiveInteger(payload.averageCycleLengthDays) ??
    toPositiveInteger(payload.averageCycleLength);

  const currentCycleDay =
    toPositiveInteger(payload.currentCycleDay) ??
    toPositiveInteger(payload.cycleDay) ??
    toPositiveInteger(payload.dayOfCycle);

  const lastPeriodStartDate =
    toIsoDate(payload.lastPeriodStartDate) ??
    toIsoDate(payload.lastMenstrualPeriodStartDate) ??
    toIsoDate(payload.cycleStartDate) ??
    toIsoDateFromSeconds(payload.startTimeInSeconds);

  if (!cycleLengthDays && !currentCycleDay && !lastPeriodStartDate) {
    return null;
  }

  return {
    cycleLengthDays,
    currentCycleDay,
    lastPeriodStartDate,
  };
}

export function createOAuthState({ clientId, redirectUri, requestedApis }) {
  const state = crypto.randomBytes(16).toString("hex");
  const session = {
    state,
    clientId,
    redirectUri,
    requestedApis,
    createdAt: nowIso(),
    expiresAt: plusMinutesIso(15),
  };
  inMemoryDb.oauthStates.set(state, session);
  return session;
}

export function consumeOAuthState(state) {
  const record = inMemoryDb.oauthStates.get(state);
  if (!record) return null;
  inMemoryDb.oauthStates.delete(state);
  return record;
}

export function linkGarminAccount() {
  throw new Error(GARMIN_UNAVAILABLE_REASON);
}

export function getGarminLinkByClientId(clientId) {
  return inMemoryDb.accountLinksByClientId.get(clientId) || null;
}

export function getGarminLinkByGarminUserId(garminUserId) {
  return inMemoryDb.accountLinksByGarminUserId.get(garminUserId) || null;
}

export function upsertSyncStatus(clientId, patch) {
  const key = syncKey(clientId, "garmin");
  const current = inMemoryDb.syncStatuses.get(key) || {
    clientId,
    provider: "garmin",
    state: "idle",
    notificationMode: "ping",
  };
  const next = { ...current, ...patch };
  inMemoryDb.syncStatuses.set(key, next);
  return next;
}

export function ingestGarminCyclePayload(clientId, summaryType, payload) {
  const patch = extractGarminCyclePatchFromPayload(summaryType, payload);
  if (!patch) return null;

  const now = nowIso();
  const existing = inMemoryDb.cycleSummaryByClientId.get(clientId) || {
    clientId,
    provider: "garmin",
    source: "womens_health_api",
    rawEventCount: 0,
  };

  const next = {
    ...existing,
    cycleLengthDays: patch.cycleLengthDays ?? existing.cycleLengthDays,
    currentCycleDay: patch.currentCycleDay ?? existing.currentCycleDay,
    lastPeriodStartDate: patch.lastPeriodStartDate ?? existing.lastPeriodStartDate,
    updatedAt: now,
    rawEventCount: (existing.rawEventCount || 0) + 1,
  };

  if (!next.currentCycleDay) {
    next.currentCycleDay = inferCurrentCycleDay(
      next.lastPeriodStartDate,
      next.cycleLengthDays
    );
  }

  inMemoryDb.cycleSummaryByClientId.set(clientId, next);
  return next;
}

export function getGarminCycleSummaryByClientId(clientId) {
  return inMemoryDb.cycleSummaryByClientId.get(clientId) || null;
}

export function getSyncStatusesForClient(clientId) {
  const garmin = {
    clientId,
    provider: "garmin",
    state: "degraded",
    notificationMode: "ping",
    lastErrorMessage: GARMIN_UNAVAILABLE_REASON,
  };

  // Include native providers so clients get a full provider status shape.
  return [
    {
      clientId,
      provider: "apple_health",
      state: "idle",
      notificationMode: "native",
    },
    {
      clientId,
      provider: "health_connect",
      state: "idle",
      notificationMode: "native",
    },
    garmin,
  ];
}

export function enqueueGarminJob(job) {
  inMemoryDb.queue.push(job);
}

export function dequeueGarminJob() {
  return inMemoryDb.queue.shift() || null;
}

export function persistRawEvent(rawEvent) {
  inMemoryDb.rawEvents.push(rawEvent);
}

export function makeRawEventId() {
  return makeId("garmin_raw");
}

export function nowTimestamp() {
  return nowIso();
}
