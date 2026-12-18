/**
 * Dummy .01 Performance Baseline payloads, marker set from imulab.co
 * (about-our-service + performance-blood-testing-uk, Aug 2026),
 * plus ApoB, zinc and copper added 3 Nov 2026 (homocysteine deferred).
 */

export const DEMO_SAMPLE_IDS = [
  "IMUDEMOSMP0001",
  "IMUDEMOSMP0002",
  "IMUDEMOPE0001",
  "IMUDEMOPE0002",
  "IMUDEMOPE0003",
];

const JOHN = {
  dateOfBirth: "1990-01-01",
  sex: "M",
  firstName: "John",
  lastName: "Doe",
};

function bm(id, name, result, unit, rule) {
  return {
    biomarkerId: id,
    biomarkerName: name,
    result: String(result),
    unit,
    interpretation: "N",
    interpretationRule: rule,
  };
}

function coreTrendMarkers({ vitD, folate, ferritin }) {
  return [
    bm("VITD", "25 OH Vitamin D", vitD, "nmol/L", "50 - 150"),
    bm("FOL", "Folate (B9)", folate, "µg/L", ">3.0"),
    bm("FERR", "Ferritin", ferritin, "µg/L", "30 - 400"),
  ];
}

function fullBaselineMarkers({ vitD, folate, ferritin }) {
  return [
    bm("RBC", "Red Blood Cell Count", "5.12", "10^12/L", "4.50 - 5.50"),
    bm("HB", "Haemoglobin", "154", "g/L", "130 - 170"),
    bm("HCT", "Haematocrit", "0.45", "L/L", "0.40 - 0.50"),
    bm("MCV", "MCV", "88", "fL", "83 - 101"),
    bm("MCH", "MCH", "30.1", "pg", "27.0 - 32.0"),
    bm("MCHC", "MCHC", "342", "g/L", "315 - 345"),
    bm("RDW", "RDW", "12.8", "%", "11.0 - 15.0"),
    bm("PLT", "Platelet Count", "248", "10^9/L", "150 - 400"),
    bm("MPV", "MPV", "10.2", "fL", "7.0 - 13.0"),

    bm("WCC", "White Cell Count", "6.4", "10^9/L", "4.0 - 11.0"),
    bm("NEUT", "Neutrophils", "3.6", "10^9/L", "2.0 - 7.5"),
    bm("LYMPH", "Lymphocytes", "2.1", "10^9/L", "1.0 - 4.0"),
    bm("MONO", "Monocytes", "0.48", "10^9/L", "0.20 - 1.00"),
    bm("EOS", "Eosinophils", "0.18", "10^9/L", "0.00 - 0.40"),
    bm("BASO", "Basophils", "0.04", "10^9/L", "0.00 - 0.10"),

    bm("IRON", "Iron", "18.4", "µmol/L", "10.6 - 28.3"),
    bm("FERR", "Ferritin", ferritin, "µg/L", "30 - 400"),
    bm("TSAT", "Transferrin Saturation", "32", "%", "20 - 50"),
    bm("UIBC", "UIBC", "38", "µmol/L", "24.2 - 70.1"),
    bm("TIBC", "TIBC", "58", "µmol/L", "41 - 77"),
    bm("TRF", "Transferrin", "2.6", "g/L", "2.0 - 3.6"),

    bm("TEST", "Testosterone", "18.6", "nmol/L", "8.6 - 29.0"),
    bm("FTEST", "Free Testosterone", "0.42", "nmol/L", "0.20 - 0.62"),
    bm("FAI", "Free Androgen Index", "48", "%", "24 - 104"),
    bm("SHBG", "SHBG", "38.4", "nmol/L", "18.3 - 54.1"),
    bm("OEST", "17-Beta Oestradiol", "86", "pmol/L", "<146"),
    bm("PROG", "Progesterone", "1.8", "nmol/L", "<4.4"),
    bm("FSH", "FSH", "4.1", "IU/L", "1.5 - 12.4"),
    bm("LH", "LH", "4.8", "IU/L", "1.7 - 8.6"),
    bm("PRL", "Prolactin", "186", "mIU/L", "86 - 324"),
    bm("DHEAS", "DHEA-S", "8.4", "µmol/L", "2.4 - 11.6"),
    bm("CORT", "Cortisol", "412", "nmol/L", "133 - 537"),

    bm("TSH", "TSH", "1.42", "mIU/L", "0.27 - 4.20"),
    bm("FT3", "Free T3", "5.1", "pmol/L", "3.1 - 6.8"),
    bm("FT4", "Free T4", "16.8", "pmol/L", "12.0 - 22.0"),

    bm("VITD", "25 OH Vitamin D", vitD, "nmol/L", "50 - 150"),
    bm("AB12", "Active B12", "95.4", "pmol/L", ">37.5"),
    bm("FOL", "Folate (B9)", folate, "µg/L", ">3.0"),
    bm("MG", "Magnesium", "0.88", "mmol/L", "0.75 - 1.02"),
    bm("ZN", "Zinc", "14.2", "µmol/L", "11.0 - 18.0"),
    bm("CU", "Copper", "16.8", "µmol/L", "11.0 - 22.0"),
    // Homocysteine is suspended until its reference range is agreed (3 Nov 2026).

    bm("HBA1", "HbA1c", "34", "mmol/mol", "<42"),
    bm("GLU", "Glucose", "4.8", "mmol/L", "3.9 - 5.8"),

    bm("CHOL", "Cholesterol", "4.9", "mmol/L", "3.5 - 6.5"),
    bm("HDL", "HDL Cholesterol", "1.38", "mmol/L", ">1.20"),
    bm("LDL", "LDL (Calculated)", "3.1", "mmol/L", "0.0 - 3.0"),
    bm("NHDL", "Non-HDL Cholesterol", "3.5", "mmol/L", "<4.0"),
    bm("CHHD", "Cholesterol/HDL Ratio", "3.6", "", "<5.0"),
    bm("TRIG", "Triglycerides", "1.05", "mmol/L", "0.0 - 1.7"),
    bm("APOB", "Apolipoprotein B", "0.92", "g/L", "<1.30"),

    bm("ALT", "ALT", "26.6", "U/L", "<33"),
    bm("AST", "AST", "24.1", "U/L", "<32"),
    bm("ALP", "ALP", "87.1", "U/L", "35 - 104"),
    bm("GGT", "Gamma GT", "28.4", "U/L", "<40"),
    bm("BILI", "Total Bilirubin", "11.2", "umol/L", "<22"),
    bm("TP", "Total Protein", "71.4", "g/L", "60 - 80"),
    bm("ALB", "Albumin", "44.2", "g/L", "35 - 50"),
    bm("GLOB", "Globulin", "27.2", "g/L", "21 - 35"),

    bm("UREA", "Urea", "5.4", "mmol/L", "2.5 - 7.8"),
    bm("CREA", "Creatinine", "84", "umol/L", "59 - 104"),
    bm("EGFR", "eGFR", "96", "mL/min/1.73m2", ">90"),
    bm("URIC", "Uric Acid", "340", "umol/L", "200 - 430"),

    bm("HSCRP", "hsCRP", "0.62", "mg/L", "<1.0"),
    bm("CK", "Creatine Kinase (CK)", "186", "U/L", "40 - 320"),
    bm("LDH", "LDH", "162", "U/L", "135 - 225"),
  ];
}

function payload({ sampleID, taken, processed, vitD, folate, ferritin, full }) {
  return {
    sampleID,
    processedAt: processed,
    sampleTakenAt: taken,
    patientDetails: JOHN,
    biomarkerResults: full
      ? fullBaselineMarkers({ vitD, folate, ferritin })
      : [
          ...coreTrendMarkers({ vitD, folate, ferritin }),
          bm("HB", "Haemoglobin", "151", "g/L", "130 - 170"),
          bm("AB12", "Active B12", "88.2", "pmol/L", ">37.5"),
          bm("HSCRP", "hsCRP", "0.84", "mg/L", "<1.0"),
        ],
  };
}

/**
 * Three dates so Vitamin D, folate and ferritin chart.
 * Latest is the full Performance Baseline (65 markers: imulab.co set plus ApoB, zinc, copper).
 * Vit D 55 matches the site example: clears the 50 nmol/L standard cutoff, still below performance.
 */
export function buildPerformanceBaselinePayloads() {
  return [
    payload({
      sampleID: "IMUDEMOPE0001",
      taken: "2025-11-15T09:10",
      processed: "2025-11-18T14:22",
      vitD: "55",
      folate: "6.8",
      ferritin: "35",
      full: false,
    }),
    payload({
      sampleID: "IMUDEMOPE0002",
      taken: "2026-01-10T09:05",
      processed: "2026-01-14T11:40",
      vitD: "68",
      folate: "9.4",
      ferritin: "48",
      full: false,
    }),
    payload({
      sampleID: "IMUDEMOPE0003",
      taken: "2026-08-28T09:30",
      processed: "2026-08-28T16:02",
      vitD: "96",
      folate: "14.8",
      ferritin: "89",
      full: true,
    }),
  ];
}
