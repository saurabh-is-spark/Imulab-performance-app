import { upsertUser, upsertConsent, upsertLabMarkerMap, mutateStore } from "./db.mjs";
import { upsertCanonicalResults } from "./upsert.mjs";
import { listLabAdapters } from "./adapters/registry.mjs";
import { alderleyAdapter } from "./adapters/alderley.mjs";
import { getRuntimeMode } from "../env.mjs";
import {
  DEMO_SAMPLE_IDS,
  buildPerformanceBaselinePayloads,
} from "./performanceBaselineSeed.mjs";

const DEMO_USERS = [
  {
    id: "1",
    name: "Admin User",
    email: "admin@imulab.com",
    password: "admin123",
    role: "admin",
  },
  {
    id: "2",
    name: "Cammy Duncan",
    email: "partner@imulab.com",
    password: "partner123",
    role: "partner",
    inviteCode: "PARTNER20",
  },
  {
    id: "4",
    name: "Dr Annabel Reed",
    email: "annabel@imulab.com",
    password: "partner123",
    role: "partner",
    inviteCode: "CLINICIAN10",
  },
  {
    id: "3",
    name: "John Doe",
    email: "client@imulab.com",
    password: "client123",
    role: "client",
    linkedPartnerId: "2",
    dateOfBirth: "1990-01-01",
    sex: "M",
  },
  {
    id: "6",
    name: "Jane Doe",
    email: "jane@imulab.com",
    password: "client123",
    role: "client",
    linkedPartnerId: "2",
    dateOfBirth: "1988-06-15",
    sex: "F",
  },
];

function seedUsers() {
  for (const user of DEMO_USERS) {
    upsertUser(user);
  }
  upsertConsent({
    id: "consent-1",
    clientId: "3",
    partnerId: "2",
    scope: { mode: "full_panel" },
    grantedAt: "2026-02-15T09:30:00.000Z",
    updatedAt: "2026-03-20T11:00:00.000Z",
  });
}

function seedMarkerMaps() {
  for (const adapter of listLabAdapters()) {
    if (typeof adapter.markerMap === "function") {
      upsertLabMarkerMap(adapter.markerMap());
    }
  }
}

function removeDemoSamples() {
  const demoIds = new Set(DEMO_SAMPLE_IDS);
  mutateStore((store) => {
    const sampleIds = new Set(
      store.samples
        .filter((sample) => demoIds.has(sample.externalSampleId))
        .map((sample) => sample.id)
    );
    store.samples = store.samples.filter((sample) => !sampleIds.has(sample.id));
    store.orders = store.orders.filter((order) => !demoIds.has(order.externalSampleId));
    store.markerResults = store.markerResults.filter((row) => !sampleIds.has(row.sampleId));
  });
}

function seedDemoResults() {
  removeDemoSamples();

  for (const payload of buildPerformanceBaselinePayloads()) {
    const [ingest] = alderleyAdapter.parseResults(payload);
    if (!ingest) continue;
    ingest.clientId = "3";
    ingest.panelName = "Performance Baseline";
    ingest.price = 249;
    ingest.testPanelCode = "PB01";
    upsertCanonicalResults(ingest);
  }
}

export function initLabStore() {
  if (getRuntimeMode() !== "demo") return;
  seedUsers();
  seedMarkerMaps();
  seedDemoResults();
}
