export const demoPanel = {
  id: "synthetic-panel",
  clientId: "synthetic-athlete",
  name: "Synthetic regression panel",
  date: "2026-01-01",
  price: 0,
  markers: [
    { id: "synthetic-marker-1", key: "bicarbonate", name: "Bicarbonate", value: 23.4, unit: "mmol/L", status: "optimal", referenceRange: "22 - 30", rawResult: "23.4", numeric: true },
    { id: "synthetic-marker-2", key: "hdl", name: "HDL Cholesterol", value: 0, unit: "mmol/L", status: "borderline", referenceRange: "> 1.20", rawResult: "HAEM", numeric: false },
  ],
};

export const demoOnlyAttribution = {
  practitionerComment: "Synthetic generated advice must never appear as a clinician review.",
  practitionerProfile: {
    name: "Dr Synthetic Reviewer",
    roleTitle: "Demo only",
    photoUrl: "https://example.invalid/demo-reviewer.png",
  },
};
