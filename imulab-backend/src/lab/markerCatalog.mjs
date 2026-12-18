/**
 * IMULAB marker keys. Lab codes belong in adapter mapping tables, not here.
 */

export const MARKER_DEFINITIONS = [
  { key: "alp", name: "ALP", aliases: ["alkaline phosphatase"], system: "Liver Function" },
  { key: "alt", name: "ALT", aliases: ["alanine aminotransferase"], system: "Liver Function" },
  { key: "ast", name: "AST", aliases: ["aspartate aminotransferase"], system: "Liver Function" },
  { key: "albumin", name: "Albumin", aliases: ["alb"], system: "Liver Function" },
  { key: "ggt", name: "Gamma GT", aliases: ["gamma gt", "ggt", "gamma-gt"], system: "Liver Function" },
  { key: "bilirubin", name: "Total Bilirubin", aliases: ["total bilirubin"], system: "Liver Function" },
  { key: "globulin", name: "Globulin", aliases: [], system: "Liver Function" },
  { key: "total_protein", name: "Total Protein", aliases: ["total protein"], system: "Liver Function" },
  { key: "vitamin_d", name: "25 OH Vitamin D", aliases: ["vitamin d", "25 oh vitamin d", "vitd", "vit d"], system: "Vitamin & Nutrient Status" },
  { key: "b12", name: "Active B12", aliases: ["active b12", "ab12", "vitamin b12"], system: "Vitamin & Nutrient Status" },
  { key: "folate", name: "Folate (B9)", aliases: ["folate (b9)", "folate", "b9"], system: "Vitamin & Nutrient Status" },
  { key: "magnesium", name: "Magnesium", aliases: [], system: "Vitamin & Nutrient Status" },
  { key: "zinc", name: "Zinc", aliases: [], system: "Vitamin & Nutrient Status" },
  { key: "copper", name: "Copper", aliases: [], system: "Vitamin & Nutrient Status" },
  { key: "cholesterol", name: "Cholesterol", aliases: ["total cholesterol", "chol"], system: "Cardiovascular Health & Cholesterol" },
  { key: "hdl", name: "HDL Cholesterol", aliases: ["hdl cholesterol", "hdl"], system: "Cardiovascular Health & Cholesterol" },
  { key: "ldl", name: "LDL (Calculated)", aliases: ["ldl (calculated)", "ldl"], system: "Cardiovascular Health & Cholesterol" },
  { key: "non_hdl", name: "Non-HDL Cholesterol", aliases: ["non-hdl cholesterol", "nhdl"], system: "Cardiovascular Health & Cholesterol" },
  { key: "triglycerides", name: "Triglycerides", aliases: ["trig"], system: "Cardiovascular Health & Cholesterol" },
  { key: "apob", name: "Apolipoprotein B", aliases: ["apolipoprotein b", "apo b"], system: "Cardiovascular Health & Cholesterol" },
  { key: "chol_hdl_ratio", name: "Cholesterol/HDL Ratio", aliases: ["cholesterol/hdl ratio", "chhd"], system: "Cardiovascular Health & Cholesterol" },
  { key: "creatinine", name: "Creatinine", aliases: [], system: "Kidney Function" },
  { key: "egfr", name: "eGFR", aliases: ["egfr"], system: "Kidney Function" },
  { key: "urea", name: "Urea", aliases: [], system: "Kidney Function" },
  { key: "ck", name: "Creatine Kinase (CK)", aliases: ["creatine kinase (ck)", "ck"], system: "Inflammation & Immune Response" },
  { key: "ldh", name: "LDH", aliases: ["lactate dehydrogenase"], system: "Inflammation & Immune Response" },
  { key: "hscrp", name: "hsCRP", aliases: ["hscrp", "crp", "high-sensitivity crp"], system: "Inflammation & Immune Response" },
  { key: "ferritin", name: "Ferritin", aliases: ["ferr"], system: "Iron Status & Oxygen Transport" },
  { key: "iron", name: "Iron", aliases: [], system: "Iron Status & Oxygen Transport" },
  { key: "transferrin_sat", name: "Transferrin Saturation", aliases: ["transferrin saturation", "tsat"], system: "Iron Status & Oxygen Transport" },
  { key: "tibc", name: "TIBC", aliases: ["iron binding capacity"], system: "Iron Status & Oxygen Transport" },
  { key: "uibc", name: "UIBC", aliases: [], system: "Iron Status & Oxygen Transport" },
  { key: "transferrin", name: "Transferrin", aliases: ["trf"], system: "Iron Status & Oxygen Transport" },
  { key: "rbc", name: "Red Blood Cell Count", aliases: ["red blood cell count"], system: "Red Blood Cells" },
  { key: "hct", name: "Haematocrit", aliases: ["haematocrit", "hematocrit"], system: "Red Blood Cells" },
  { key: "mcv", name: "MCV", aliases: [], system: "Red Blood Cells" },
  { key: "mch", name: "MCH", aliases: [], system: "Red Blood Cells" },
  { key: "mchc", name: "MCHC", aliases: [], system: "Red Blood Cells" },
  { key: "rdw", name: "RDW", aliases: [], system: "Red Blood Cells" },
  { key: "platelets", name: "Platelet Count", aliases: ["platelet count", "plt"], system: "Red Blood Cells" },
  { key: "mpv", name: "MPV", aliases: [], system: "Red Blood Cells" },
  { key: "wcc", name: "White Cell Count", aliases: ["white cell count", "wbc"], system: "White Blood Cells & Immune Function" },
  { key: "neutrophils", name: "Neutrophils", aliases: ["neut"], system: "White Blood Cells & Immune Function" },
  { key: "lymphocytes", name: "Lymphocytes", aliases: ["lymph"], system: "White Blood Cells & Immune Function" },
  { key: "monocytes", name: "Monocytes", aliases: ["mono"], system: "White Blood Cells & Immune Function" },
  { key: "eosinophils", name: "Eosinophils", aliases: ["eos"], system: "White Blood Cells & Immune Function" },
  { key: "basophils", name: "Basophils", aliases: ["baso"], system: "White Blood Cells & Immune Function" },
  { key: "shbg", name: "SHBG", aliases: [], system: "Sex Hormones & Reproductive Health" },
  { key: "fai", name: "Free Androgen Index", aliases: ["free androgen index"], system: "Sex Hormones & Reproductive Health" },
  { key: "progesterone", name: "Progesterone", aliases: [], system: "Sex Hormones & Reproductive Health" },
  { key: "fsh", name: "FSH", aliases: [], system: "Sex Hormones & Reproductive Health" },
  { key: "lh", name: "LH", aliases: ["luteinising hormone"], system: "Sex Hormones & Reproductive Health" },
  { key: "prolactin", name: "Prolactin", aliases: ["prl"], system: "Sex Hormones & Reproductive Health" },
  { key: "dheas", name: "DHEA-S", aliases: ["dhea-s", "dheas"], system: "Sex Hormones & Reproductive Health" },
  { key: "uric_acid", name: "Uric Acid", aliases: ["urate"], system: "Kidney Function" },
  { key: "hba1c", name: "HbA1c", aliases: ["hba1c", "hba1"], system: "Blood Sugar & Diabetes Risk" },
  { key: "glucose", name: "Glucose", aliases: ["glu"], system: "Blood Sugar & Diabetes Risk" },
  { key: "insulin", name: "Insulin", aliases: ["in"], system: "Blood Sugar & Diabetes Risk" },
  { key: "bicarbonate", name: "Bicarbonate", aliases: ["bic", "hco3"], system: "Kidney Function" },
  { key: "chloride", name: "Chloride", aliases: ["cl"], system: "Kidney Function" },
  { key: "sodium", name: "Sodium", aliases: ["na"], system: "Kidney Function" },
  { key: "potassium", name: "Potassium", aliases: ["k"], system: "Kidney Function" },
  { key: "tsh", name: "TSH", aliases: [], system: "Thyroid Function & Hormonal Balance" },
  { key: "free_t3", name: "Free T3", aliases: ["free t3"], system: "Thyroid Function & Hormonal Balance" },
  { key: "free_t4", name: "Free T4", aliases: ["free t4"], system: "Thyroid Function & Hormonal Balance" },
  { key: "cortisol", name: "Cortisol", aliases: [], system: "Thyroid Function & Hormonal Balance" },
  { key: "testosterone", name: "Testosterone", aliases: [], system: "Sex Hormones & Reproductive Health" },
  { key: "free_testosterone", name: "Free Testosterone", aliases: ["free testosterone"], system: "Sex Hormones & Reproductive Health" },
  { key: "oestradiol", name: "17-Beta Oestradiol", aliases: ["17-beta oestradiol", "estradiol"], system: "Sex Hormones & Reproductive Health" },
  { key: "haemoglobin", name: "Haemoglobin", aliases: ["hemoglobin"], system: "Red Blood Cells" },
];

const byKey = new Map();
const byAlias = new Map();

for (const def of MARKER_DEFINITIONS) {
  byKey.set(def.key, def);
  byAlias.set(def.key, def);
  byAlias.set(def.name.trim().toLowerCase(), def);
  for (const alias of def.aliases) {
    byAlias.set(alias.trim().toLowerCase(), def);
  }
}

export function resolveMarkerKey(nameOrKey) {
  const raw = String(nameOrKey || "").trim();
  if (!raw) return "unknown";
  const lower = raw.toLowerCase();
  const hit = byKey.get(lower) || byAlias.get(lower);
  if (hit) return hit.key;
  return lower.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "unknown";
}

export function getMarkerDefinition(key) {
  return byKey.get(key) || null;
}

export function displayNameForMarker(key, fallbackName) {
  return getMarkerDefinition(key)?.name || fallbackName || key;
}

export function applyImulabDisplayRanges(marker) {
  return marker;
}
