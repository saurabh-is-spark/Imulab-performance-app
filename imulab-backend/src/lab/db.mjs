import fs from "node:fs";
import path from "node:path";
import { makeId } from "./ids.mjs";
import { nowIso } from "./canonical.mjs";

function resolveDbPath() {
  if (process.env.IMULAB_LAB_DB_PATH) {
    return path.resolve(process.env.IMULAB_LAB_DB_PATH);
  }
  return path.resolve(process.cwd(), "data", "lab-store.json");
}

function emptyStore() {
  return {
    patients: [],
    orders: [],
    samples: [],
    markerResults: [],
    rawPayloads: [],
    labMarkerMap: [],
    users: [],
    consents: [],
  };
}

let cache = null;
let dbPath = resolveDbPath();

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function loadFromDisk() {
  dbPath = resolveDbPath();
  if (!fs.existsSync(dbPath)) return emptyStore();
  try {
    const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    return { ...emptyStore(), ...parsed };
  } catch {
    return emptyStore();
  }
}

function persist(store) {
  dbPath = resolveDbPath();
  ensureDir(dbPath);
  const tmp = `${dbPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmp, dbPath);
}

export function getStore() {
  if (!cache) cache = loadFromDisk();
  return cache;
}

export function saveStore() {
  persist(getStore());
}

export function resetStoreForTests(store) {
  cache = { ...emptyStore(), ...store };
  persist(cache);
  return cache;
}

export function reloadStore() {
  cache = loadFromDisk();
  return cache;
}

export function mutateStore(mutator) {
  const store = getStore();
  const result = mutator(store);
  persist(store);
  return result;
}

export function findUserByEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  return getStore().users.find((user) => user.email.trim().toLowerCase() === normalized) || null;
}

export function findUserById(id) {
  return getStore().users.find((user) => user.id === id) || null;
}

export function upsertUser(user) {
  return mutateStore((store) => {
    const existing = store.users.find(
      (entry) => entry.id === user.id || entry.email.trim().toLowerCase() === user.email.trim().toLowerCase()
    );
    if (existing) {
      Object.assign(existing, user, { id: existing.id });
      return existing;
    }
    store.users.push(user);
    return user;
  });
}

export function findConsent(clientId, partnerId) {
  return (
    getStore().consents.find(
      (entry) => entry.clientId === clientId && entry.partnerId === partnerId
    ) || null
  );
}

export function upsertConsent(record) {
  return mutateStore((store) => {
    const existing = store.consents.find(
      (entry) => entry.clientId === record.clientId && entry.partnerId === record.partnerId
    );
    if (existing) {
      Object.assign(existing, record, { id: existing.id });
      return existing;
    }
    const next = { id: record.id || makeId("consent"), ...record };
    store.consents.push(next);
    return next;
  });
}

export function findPatientByClientId(clientId) {
  return getStore().patients.find((entry) => entry.clientId === clientId) || null;
}

export function findSample(labId, externalSampleId) {
  return (
    getStore().samples.find(
      (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
    ) || null
  );
}

export function findSampleById(sampleId) {
  return getStore().samples.find((entry) => entry.id === sampleId) || null;
}

export function findOrder(labId, externalSampleId) {
  return (
    getStore().orders.find(
      (entry) => entry.labId === labId && entry.externalSampleId === externalSampleId
    ) || null
  );
}

export function listSamplesForClient(clientId) {
  return getStore().samples.filter((entry) => entry.clientId === clientId);
}

export function listMarkerResultsForSample(sampleId) {
  return getStore().markerResults.filter((entry) => entry.sampleId === sampleId);
}

export function listOrdersForClient(clientId) {
  return getStore().orders.filter((entry) => entry.clientId === clientId);
}

export function appendRawPayload(row) {
  return mutateStore((store) => {
    const next = {
      id: makeId("raw"),
      receivedAt: nowIso(),
      ...row,
    };
    store.rawPayloads.push(next);
    return next;
  });
}

export function upsertLabMarkerMap(rows) {
  return mutateStore((store) => {
    for (const row of rows) {
      const existing = store.labMarkerMap.find(
        (entry) => entry.labId === row.labId && entry.labCode === row.labCode
      );
      if (existing) {
        Object.assign(existing, row);
      } else {
        store.labMarkerMap.push({ id: makeId("map"), ...row });
      }
    }
    return store.labMarkerMap.filter((entry) => entry.labId === rows[0]?.labId);
  });
}

export function lookupMarkerKey(labId, labCode) {
  const code = String(labCode || "").trim().toUpperCase();
  const row = getStore().labMarkerMap.find(
    (entry) => entry.labId === labId && entry.labCode === code
  );
  return row?.markerKey || null;
}

export { makeId };
