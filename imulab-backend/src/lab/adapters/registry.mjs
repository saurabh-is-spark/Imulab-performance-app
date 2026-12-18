import { alderleyAdapter } from "./alderley.mjs";

const adapters = new Map();

export function registerLabAdapter(adapter) {
  adapters.set(adapter.labId, adapter);
}

export function getLabAdapter(labId) {
  return adapters.get(String(labId || "").trim()) || null;
}

export function listLabAdapters() {
  return [...adapters.values()];
}

registerLabAdapter(alderleyAdapter);
