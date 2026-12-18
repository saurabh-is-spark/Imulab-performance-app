import { markerKeyOf, resolveMarkerKey } from "./markerKeys";

export const SYSTEM_ORDER = [
  "Red Blood Cells",
  "White Blood Cells & Immune Function",
  "Iron Status & Oxygen Transport",
  "Sex Hormones & Reproductive Health",
  "Thyroid Function & Hormonal Balance",
  "Vitamin & Nutrient Status",
  "Blood Sugar & Diabetes Risk",
  "Cardiovascular Health & Cholesterol",
  "Liver Function",
  "Kidney Function",
  "Inflammation & Immune Response",
  "Other",
] as const;

const SYSTEM_BY_MARKER_NAME: Record<string, (typeof SYSTEM_ORDER)[number]> = {
  // Liver Function
  "alp": "Liver Function",
  "alt": "Liver Function",
  "ast": "Liver Function",
  "total bilirubin": "Liver Function",
  "gamma gt": "Liver Function",
  ggt: "Liver Function",
  "globulin": "Liver Function",
  "total protein": "Liver Function",

  // Vitamin & Nutrient Status
  "active b12": "Vitamin & Nutrient Status",
  "folate (b9)": "Vitamin & Nutrient Status",
  "vitamin d": "Vitamin & Nutrient Status",
  "25 oh vitamin d": "Vitamin & Nutrient Status",
  vitamin_d: "Vitamin & Nutrient Status",
  magnesium: "Vitamin & Nutrient Status",
  bicarbonate: "Kidney Function",
  chloride: "Kidney Function",
  sodium: "Kidney Function",
  potassium: "Kidney Function",
  albumin: "Liver Function",
  glucose: "Blood Sugar & Diabetes Risk",
  insulin: "Blood Sugar & Diabetes Risk",

  // Cardiovascular Health & Cholesterol
  "cholesterol/hdl ratio": "Cardiovascular Health & Cholesterol",
  "cholesterol": "Cardiovascular Health & Cholesterol",
  "hdl cholesterol": "Cardiovascular Health & Cholesterol",
  "ldl (calculated)": "Cardiovascular Health & Cholesterol",
  "non-hdl cholesterol": "Cardiovascular Health & Cholesterol",
  "triglycerides": "Cardiovascular Health & Cholesterol",

  // Kidney Function
  "creatine kinase (ck)": "Inflammation & Immune Response",
  ck: "Inflammation & Immune Response",
  ldh: "Inflammation & Immune Response",
  "creatinine": "Kidney Function",
  "egfr": "Kidney Function",
  "urea": "Kidney Function",
  "uric acid": "Kidney Function",
  uric_acid: "Kidney Function",

  // Inflammation & Immune Response
  "hscrp": "Inflammation & Immune Response",
  "hs-crp": "Inflammation & Immune Response",
  "hs crp": "Inflammation & Immune Response",

  // Sex Hormones & Reproductive Health
  "dhea-s": "Sex Hormones & Reproductive Health",
  dheas: "Sex Hormones & Reproductive Health",
  "fsh": "Sex Hormones & Reproductive Health",
  fai: "Sex Hormones & Reproductive Health",
  "free androgen index": "Sex Hormones & Reproductive Health",
  "igf-1": "Sex Hormones & Reproductive Health",
  "luteinising hormone": "Sex Hormones & Reproductive Health",
  lh: "Sex Hormones & Reproductive Health",
  "17-beta oestradiol": "Sex Hormones & Reproductive Health",
  "progesterone": "Sex Hormones & Reproductive Health",
  "prolactin": "Sex Hormones & Reproductive Health",
  "shbg": "Sex Hormones & Reproductive Health",
  "testosterone": "Sex Hormones & Reproductive Health",
  "free testosterone": "Sex Hormones & Reproductive Health",

  // Iron Status & Oxygen Transport
  ferritin: "Iron Status & Oxygen Transport",
  "iron": "Iron Status & Oxygen Transport",
  "transferrin saturation": "Iron Status & Oxygen Transport",
  transferrin_sat: "Iron Status & Oxygen Transport",
  "tibc": "Iron Status & Oxygen Transport",
  "uibc": "Iron Status & Oxygen Transport",
  transferrin: "Iron Status & Oxygen Transport",

  // Thyroid Function & Hormonal Balance
  cortisol: "Sex Hormones & Reproductive Health",
  "free t3": "Thyroid Function & Hormonal Balance",
  "free t4": "Thyroid Function & Hormonal Balance",
  "tsh": "Thyroid Function & Hormonal Balance",

  // White Blood Cells & Immune Function
  "basophils": "White Blood Cells & Immune Function",
  "eosinophils": "White Blood Cells & Immune Function",
  "lymphocytes": "White Blood Cells & Immune Function",
  "monocytes": "White Blood Cells & Immune Function",
  "neutrophils": "White Blood Cells & Immune Function",
  "white cell count": "White Blood Cells & Immune Function",
  wcc: "White Blood Cells & Immune Function",

  // Blood Sugar & Diabetes Risk
  "hba1c": "Blood Sugar & Diabetes Risk",

  // Red Blood Cells
  "hct": "Red Blood Cells",
  haematocrit: "Red Blood Cells",
  "haemoglobin": "Red Blood Cells",
  "mch": "Red Blood Cells",
  "mchc": "Red Blood Cells",
  "mcv": "Red Blood Cells",
  "rbc": "Red Blood Cells",
  "red blood cell count": "Red Blood Cells",
  "rdw": "Red Blood Cells",
  "platelet count": "Red Blood Cells",
  platelets: "Red Blood Cells",
  mpv: "Red Blood Cells",
};

function normalizeMarkerName(name: string) {
  return name.trim().toLowerCase();
}

export function getSystemForMarker(
  nameOrMarker: string | { name: string; key?: string }
): (typeof SYSTEM_ORDER)[number] {
  const name = typeof nameOrMarker === "string" ? nameOrMarker : nameOrMarker.name;
  const key =
    typeof nameOrMarker === "string"
      ? resolveMarkerKey(nameOrMarker)
      : markerKeyOf(nameOrMarker);
  return (
    SYSTEM_BY_MARKER_NAME[key] ??
    SYSTEM_BY_MARKER_NAME[normalizeMarkerName(name)] ??
    "Other"
  );
}
