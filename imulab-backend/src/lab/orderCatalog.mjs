/**
 * LAB-06: the panels an athlete may order, with the laboratory that runs each one and the test-panel code
 * sent on the order. Each entry names its laboratory, so the order flow takes the laboratory from the panel
 * ordered and never assumes one. The codes are the prototype adapter's panel definitions (LAB-02 catalogue).
 * They have not been confirmed by Alderley as orderable panels and prices are not approved production facts,
 * so every price is 0 here. Anything not listed cannot be ordered; the request is refused before any record
 * or vendor call. PerformanceBaseline carries every code of the Performance Baseline seed in seed order (65 codes,
 * homocysteine deferred); ApoB, zinc and copper codes were confirmed by Alderley on 10 November 2026, the panel
 * as a whole has not been ordered yet.
 */
export const PERFORMANCE_BASELINE_CODES = Object.freeze([
  "RBC", "HB", "HCT", "MCV", "MCH", "MCHC", "RDW", "PLT", "MPV", "WCC", "NEUT", "LYMPH", "MONO", "EOS", "BASO",
  "IRON", "FERR", "TSAT", "UIBC", "TIBC", "TRF",
  "TEST", "FTEST", "FAI", "SHBG", "OEST", "PROG", "FSH", "LH", "PRL", "DHEAS", "CORT",
  "TSH", "FT3", "FT4",
  "VITD", "AB12", "FOL", "MG", "ZN", "CU",
  "HBA1", "GLU",
  "CHOL", "HDL", "LDL", "NHDL", "CHHD", "TRIG", "APOB",
  "ALT", "AST", "ALP", "GGT", "BILI", "TP", "ALB", "GLOB", "UREA", "CREA", "EGFR", "URIC",
  "HSCRP", "CK", "LDH",
]);

export const ORDER_CATALOG = Object.freeze({
  PerformanceBaseline: Object.freeze({ panelName: "PerformanceBaseline", labId: "alderley", testPanelCode: PERFORMANCE_BASELINE_CODES.join("+"), price: 0 }),
  ProEdge: Object.freeze({ panelName: "ProEdge", labId: "alderley", testPanelCode: "AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1", price: 0 }),
  StrongState: Object.freeze({ panelName: "StrongState", labId: "alderley", testPanelCode: "FERR+VITD+ALT+ALP+GGT+HBA1+HDL+LDL+CHOL+TRIG", price: 0 }),
  PowerForm: Object.freeze({ panelName: "PowerForm", labId: "alderley", testPanelCode: "AB12+B12+ALT+ALP+ALB+GGT+HBA1", price: 0 }),
});

export const ORDERABLE_PANELS = Object.freeze(Object.keys(ORDER_CATALOG));

export function catalogEntry(panelName, catalog = ORDER_CATALOG) {
  return Object.hasOwn(catalog, panelName) ? catalog[panelName] : null;
}
