export const fixtureMetadata = Object.freeze({
  synthetic: true,
  vendorApproved: false,
  contractVersion: "1.0.0",
  frozenContractCommit: "8b85aeac9c4516fd1c5d944c69f2667056fc67fb",
  dispatchCommit: "ce3fffd13306cd62dfb4e91d4fdcf7548250bc3d",
  fixtureSchemaVersion: "lab-event-scenario-v1",
  targetFixtureSchemaVersion: "fixture-input-v1",
  execution: "BLOCKED_DRIVER_BINDING",
  purpose: "Synthetic persistence and quarantine expectations aligned to TL-02 1.0.0; not a vendor wire contract.",
});

const labId = "synthetic-lab";
const externalSampleId = "SYNTHETIC-ACCESSION-001";
const sampleId = "synthetic-sample-001";
const patientId = "synthetic-patient-001";
const clientId = "synthetic-athlete-001";
const orderId = "synthetic-order-001";
const receivedAt = "2026-01-02T12:00:00.000Z";

const patient = {
  id: patientId,
  clientId,
  firstName: "Synthetic",
  lastName: "Fixture",
  dateOfBirth: "2000-01-01",
};
const order = { id: orderId, labId, externalSampleId, patientId, clientId, status: "ordered" };
const sample = {
  id: sampleId,
  labId,
  externalSampleId,
  orderId,
  patientId,
  clientId,
  status: "ordered",
  currentRevision: null,
  resultStatus: null,
};

const bicarbonateInput = {
  markerKey: "bicarbonate",
  name: "Bicarbonate",
  valueRaw: "23.4",
  unit: "mmol/L",
  sourceRange: "22.0 - 30.0",
  sourceFlag: "N",
};
const ferritinInput = {
  markerKey: "ferritin",
  name: "Ferritin",
  valueRaw: "35",
  unit: "µg/L",
  sourceRange: "30 - 400",
  sourceFlag: "N",
};
const bicarbonateRow = {
  id: "synthetic-marker-bicarbonate",
  sampleId,
  labId,
  markerKey: "bicarbonate",
  name: "Bicarbonate",
  valueRaw: "23.4",
  valueNumeric: 23.4,
  unit: "mmol/L",
  sourceRange: "22.0 - 30.0",
  sourceFlag: "N",
  resultRevision: 1,
};
const ferritinRow = {
  id: "synthetic-marker-ferritin",
  sampleId,
  labId,
  markerKey: "ferritin",
  name: "Ferritin",
  valueRaw: "35",
  valueNumeric: 35,
  unit: "µg/L",
  sourceRange: "30 - 400",
  sourceFlag: "N",
  resultRevision: 2,
};

function payload(eventId, revision, resultStatus, markers, extra = {}) {
  return { eventId, labId, externalSampleId, revision, resultStatus, markers, ...extra };
}

function request(body, authentication = "valid") {
  return { authentication, receivedAt, payload: body };
}

function initialState() {
  return {
    patients: [patient],
    orders: [order],
    samples: [sample],
    markerResults: [],
    events: [],
    revisions: [],
    quarantine: [],
    securityAudit: [],
  };
}

function eventRecord(body, decision, reason = null) {
  return {
    labId: body.labId,
    eventId: body.eventId,
    externalSampleId: body.externalSampleId,
    revision: body.revision,
    decision,
    reason,
    receivedAt,
    rawPayload: body,
  };
}

function acceptedState(before, body, markerResults) {
  const status = body.resultStatus === "partial" ? "received" : "complete";
  return {
    ...before,
    orders: [{ ...order, status }],
    samples: [{ ...sample, status, currentRevision: body.revision, resultStatus: body.resultStatus }],
    markerResults,
    events: [...before.events, eventRecord(body, "applied")],
    revisions: [...before.revisions, {
      sampleId,
      revision: body.revision,
      resultStatus: body.resultStatus,
      eventId: body.eventId,
      correctsRevision: body.correctsRevision ?? null,
      markerResults,
    }],
  };
}

function expected(decision, persisted, reason = null) {
  return { decision, reason, persisted };
}

function quarantinedState(before, body, reason, { recordEvent = true } = {}) {
  return {
    ...before,
    events: recordEvent ? [...before.events, eventRecord(body, "quarantined", reason)] : before.events,
    quarantine: [...before.quarantine, {
      labId: body.labId,
      eventId: body.eventId,
      externalSampleId: body.externalSampleId,
      reason,
      status: "open",
      receivedAt,
      rawPayload: body,
    }],
  };
}

const partialOne = payload("synthetic-event-partial-1", 1, "partial", [bicarbonateInput]);
const partialTwo = payload("synthetic-event-partial-2", 2, "partial", [ferritinInput]);
const finalThree = payload("synthetic-event-final-3", 3, "final", [{ ...ferritinInput, valueRaw: "48" }]);
const correctedFour = payload("synthetic-event-correction-4", 4, "corrected", [
  { ...ferritinInput, valueRaw: "52" },
], { correctsRevision: 3 });

const partialStateOne = acceptedState(initialState(), partialOne, [bicarbonateRow]);
const partialStateTwo = acceptedState(partialStateOne, partialTwo, [bicarbonateRow, ferritinRow]);
const finalStateThree = acceptedState(partialStateTwo, finalThree, [
  bicarbonateRow,
  { ...ferritinRow, valueRaw: "48", valueNumeric: 48, resultRevision: 3 },
]);
const correctedStateFour = acceptedState(finalStateThree, correctedFour, [
  bicarbonateRow,
  { ...ferritinRow, valueRaw: "52", valueNumeric: 52, resultRevision: 4 },
]);

const authScenarios = ["missing_configuration", "placeholder_configuration", "missing", "invalid"].map(
  (authentication) => ({
    id: `auth-${authentication}`,
    covers: ["vendor-auth"],
    initial: initialState(),
    steps: [{
      request: request(partialOne, authentication),
      expected: expected("rejected", {
        ...initialState(),
        securityAudit: [{ type: "lab_auth_denied", labId, reason: authentication, receivedAt }],
      }, authentication),
    }],
  })
);

function quarantineScenario(id, before, body, reason, covers, options) {
  return {
    id,
    covers,
    initial: before,
    steps: [{ request: request(body), expected: expected(
      "quarantined", quarantinedState(before, body, reason, options), reason
    ) }],
  };
}

const unknownAccession = {
  ...partialOne,
  externalSampleId: "SYNTHETIC-UNKNOWN",
  clientId,
  patient: { ...patient },
};
const unknownState = quarantinedState(initialState(), unknownAccession, "unknown_accession");
const staleBody = payload("synthetic-event-stale-2", 2, "partial", [{ ...ferritinInput, valueRaw: "12" }]);
const nonnumericBody = payload("synthetic-event-nonnumeric-1", 1, "final", [
  { markerKey: "hdl", name: "HDL Cholesterol", valueRaw: "HAEM", unit: "mmol/L", sourceRange: "> 1.20", sourceFlag: "N" },
  { markerKey: "hscrp", name: "hsCRP", valueRaw: "<0.3", unit: "mg/L", sourceRange: "< 5", sourceFlag: "N" },
  { markerKey: "ferritin", name: "Ferritin", valueRaw: "", unit: "µg/L", sourceRange: "30 - 400", sourceFlag: "" },
  bicarbonateInput,
]);
const nonnumericRows = [
  { id: "synthetic-marker-hdl", sampleId, labId, markerKey: "hdl", name: "HDL Cholesterol", valueRaw: "HAEM", valueNumeric: null, unit: "mmol/L", sourceRange: "> 1.20", sourceFlag: "N", resultRevision: 1 },
  { id: "synthetic-marker-hscrp", sampleId, labId, markerKey: "hscrp", name: "hsCRP", valueRaw: "<0.3", valueNumeric: null, unit: "mg/L", sourceRange: "< 5", sourceFlag: "N", resultRevision: 1 },
  { ...ferritinRow, valueRaw: "", valueNumeric: null, sourceFlag: "", resultRevision: 1 },
  bicarbonateRow,
];

export const labEventScenarios = [
  ...authScenarios,
  {
    id: "trusted-accession-valid-auth",
    covers: ["vendor-auth", "trusted-accession"],
    initial: initialState(),
    steps: [{ request: request(partialOne), expected: expected("applied", partialStateOne) }],
  },
  {
    id: "unknown-accession-cannot-attach-by-patient-or-client-hint",
    covers: ["unknown-accession", "duplicate", "quarantine"],
    initial: initialState(),
    steps: [
      { request: request(unknownAccession), expected: expected("quarantined", unknownState, "unknown_accession") },
      { request: request(unknownAccession), expected: expected("duplicate", unknownState) },
    ],
  },
  quarantineScenario("accession-is-vendor-scoped", initialState(), {
    ...partialOne, labId: "synthetic-other-lab",
  }, "unknown_accession", ["unknown-accession", "quarantine"]),
  quarantineScenario("ambiguous-trusted-orders", {
    ...initialState(),
    orders: [order, { ...order, id: "synthetic-order-ambiguous", clientId: "synthetic-athlete-002" }],
  }, partialOne, "ambiguous_accession", ["unknown-accession", "quarantine"]),
  quarantineScenario("conflicting-client-hint-cannot-reassign-order", initialState(), {
    ...partialOne, clientId: "synthetic-athlete-002",
  }, "identity_conflict", ["trusted-accession", "quarantine"]),
  {
    id: "partial-final-corrected-sequence",
    covers: ["partial", "final", "corrected", "duplicate"],
    initial: initialState(),
    steps: [
      { request: request(partialOne), expected: expected("applied", partialStateOne) },
      { request: request(partialTwo), expected: expected("applied", partialStateTwo) },
      { request: request(finalThree), expected: expected("applied", finalStateThree) },
      { request: request(finalThree), expected: expected("duplicate", finalStateThree) },
      { request: request(correctedFour), expected: expected("applied", correctedStateFour) },
      { request: request(correctedFour), expected: expected("duplicate", correctedStateFour) },
    ],
  },
  {
    id: "stale-revision-arrives-after-final",
    covers: ["stale", "duplicate"],
    initial: finalStateThree,
    steps: [
      {
        request: request(staleBody),
        expected: expected("ignored", {
          ...finalStateThree,
          events: [...finalStateThree.events, eventRecord(staleBody, "ignored", "stale_revision")],
        }, "stale_revision"),
      },
      {
        request: request(finalThree),
        expected: expected("duplicate", {
          ...finalStateThree,
          events: [...finalStateThree.events, eventRecord(staleBody, "ignored", "stale_revision")],
        }),
      },
    ],
  },
  quarantineScenario("event-id-reused-with-different-content", finalStateThree, {
    ...finalThree, markers: [{ ...ferritinInput, valueRaw: "90" }],
  }, "event_id_conflict", ["duplicate", "quarantine"], { recordEvent: false }),
  quarantineScenario("same-revision-with-new-event-and-different-content", finalStateThree,
    payload("synthetic-event-conflicting-3", 3, "final", [{ ...ferritinInput, valueRaw: "90" }]),
    "revision_conflict", ["stale", "quarantine"]),
  quarantineScenario("partial-cannot-reopen-final", finalStateThree,
    payload("synthetic-event-late-partial-4", 4, "partial", [bicarbonateInput]),
    "status_regression", ["partial", "final", "quarantine"]),
  quarantineScenario("final-cannot-overwrite-correction", correctedStateFour,
    payload("synthetic-event-late-final-5", 5, "final", [ferritinInput]),
    "correction_required", ["corrected", "final", "quarantine"]),
  quarantineScenario("correction-needs-known-target", finalStateThree, {
    ...correctedFour, correctsRevision: 99,
  }, "unknown_correction_target", ["corrected", "quarantine"]),
  quarantineScenario("missing-revision-is-quarantined", initialState(), {
    ...partialOne, revision: null,
  }, "missing_revision", ["stale", "quarantine"]),
  {
    id: "nonnumeric-source-results-are-preserved",
    covers: ["nonnumeric", "final"],
    initial: initialState(),
    steps: [{
      request: request(nonnumericBody),
      expected: expected("applied", acceptedState(initialState(), nonnumericBody, nonnumericRows)),
    }],
  },
];

export const numericResultFixtures = [
  { raw: "HAEM", numeric: null },
  { raw: "<0.3", numeric: null },
  { raw: ">1000", numeric: null },
  { raw: "", numeric: null },
  { raw: "Not performed", numeric: null },
  { raw: null, numeric: null },
  { raw: "NaN", numeric: null },
  { raw: "Infinity", numeric: null },
  { raw: "0", numeric: 0 },
  { raw: "23,4", numeric: 23.4 },
  { raw: " 23.4 ", numeric: 23.4 },
];
