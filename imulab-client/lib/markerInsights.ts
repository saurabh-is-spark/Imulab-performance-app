import { getSystemForMarker } from "./markerSystems";

export interface MarkerInsight {
  about: string;
  high: string;
  low: string;
}

function normalizeMarkerName(name: string): string {
  return name.trim().toLowerCase();
}

const MARKER_INSIGHTS: Record<string, MarkerInsight> = {
  alp: {
    about: "ALP reflects liver and bile-duct activity and can also be influenced by bone turnover.",
    high: "A high ALP can reflect liver or bile-flow stress and should be interpreted with ALT, AST, and GGT.",
    low: "A low ALP is often benign but can occasionally relate to low nutrient status or reduced bone turnover.",
  },
  alt: {
    about: "ALT is a liver enzyme used to monitor liver-cell stress.",
    high: "A high ALT can indicate liver-cell irritation from factors such as alcohol, medication, or fatty liver.",
    low: "A low ALT is usually not clinically concerning on its own.",
  },
  ast: {
    about: "AST is an enzyme found in liver and muscle tissue and helps assess recovery and tissue stress.",
    high: "A high AST can rise with hard training, muscle injury, or liver stress, so context matters.",
    low: "A low AST is generally not concerning clinically.",
  },
  "total bilirubin": {
    about: "Bilirubin reflects haem breakdown and liver clearance function.",
    high: "A high bilirubin can occur with benign Gilbert syndrome, dehydration, or liver and bile-flow issues.",
    low: "A low bilirubin is usually not clinically significant.",
  },
  "gamma gt": {
    about: "GGT is a liver and bile-duct enzyme often used with other liver markers.",
    high: "A high GGT may indicate liver or bile-flow stress and can rise with alcohol or metabolic strain.",
    low: "A low GGT is generally favourable and not concerning.",
  },
  globulin: {
    about: "Globulin measures key blood proteins related to immune function and transport.",
    high: "A high globulin may reflect immune activation, inflammation, or dehydration.",
    low: "A low globulin can suggest low protein status, dilution, or reduced immune protein production.",
  },
  "total protein": {
    about: "Total protein combines albumin and globulin to reflect protein balance and hydration state.",
    high: "A high total protein often reflects dehydration or increased circulating proteins.",
    low: "A low total protein can reflect low intake, absorption issues, or reduced liver protein synthesis.",
  },
  "active b12": {
    about: "Active B12 estimates the bioavailable form of vitamin B12 used in red-cell and nerve function.",
    high: "A high active B12 is often due to supplementation and should be interpreted with symptoms and history.",
    low: "A low active B12 can be linked to fatigue, neurological symptoms, and impaired red-cell production.",
  },
  "folate (b9)": {
    about: "Folate supports DNA synthesis, methylation, and healthy red-blood-cell formation.",
    high: "A high folate often reflects supplementation or high dietary intake.",
    low: "A low folate can contribute to low mood, fatigue, and macrocytic anaemia patterns.",
  },
  "25 oh vitamin d": {
    about: "25 OH vitamin D is the main blood marker of vitamin D status for immune and musculoskeletal health.",
    high: "A high level is usually supplementation-related; very high values should be reviewed for safety.",
    low: "A low level is common and may affect bone health, immunity, and recovery quality.",
  },
  cholesterol: {
    about: "Total cholesterol reflects circulating cholesterol across all lipoprotein particles.",
    high: "A high value can increase long-term cardiovascular risk depending on LDL, HDL, and triglyceride context.",
    low: "A low value is often not problematic but should be reviewed alongside nutrition and overall health.",
  },
  "hdl cholesterol": {
    about: "HDL helps transport cholesterol back to the liver and is part of cardiovascular risk context.",
    high: "A high HDL is usually favourable, though interpretation should include total lipid pattern.",
    low: "A low HDL can be associated with higher cardiometabolic risk and lower aerobic fitness.",
  },
  "ldl (calculated)": {
    about: "LDL is a key atherogenic lipid marker used to assess cardiovascular risk over time.",
    high: "A high LDL may increase long-term cardiovascular risk and is usually reviewed with lifestyle and family history.",
    low: "A low LDL is often favourable for cardiovascular risk reduction.",
  },
  "non-hdl cholesterol": {
    about: "Non-HDL captures all atherogenic cholesterol fractions and complements LDL interpretation.",
    high: "A high non-HDL can indicate elevated cardiovascular risk burden.",
    low: "A low non-HDL is generally favourable from a cardiometabolic perspective.",
  },
  triglycerides: {
    about: "Triglycerides reflect circulating fat energy and metabolic handling of carbohydrates and alcohol.",
    high: "A high triglyceride level can signal insulin resistance, excess alcohol, or high energy surplus.",
    low: "A low triglyceride level is commonly favourable and often seen with good metabolic control.",
  },
  creatinine: {
    about: "Creatinine helps estimate kidney filtration and is also influenced by muscle mass.",
    high: "A high creatinine can suggest lower filtration, dehydration, or high muscle turnover.",
    low: "A low creatinine is often linked to lower muscle mass and is not usually harmful by itself.",
  },
  egfr: {
    about: "eGFR estimates kidney filtration capacity over time.",
    high: "A high eGFR is usually acceptable; interpretation depends on clinical context.",
    low: "A low eGFR can indicate reduced kidney filtration and warrants follow-up trend review.",
  },
  urea: {
    about: "Urea reflects protein metabolism and renal clearance, and can shift with hydration.",
    high: "A high urea may occur with dehydration, high protein intake, or reduced kidney clearance.",
    low: "A low urea can occur with lower protein intake, dilution, or liver synthesis changes.",
  },
  hscrp: {
    about: "hsCRP is a sensitive marker of low-grade systemic inflammation.",
    high: "A high hsCRP may reflect infection, inflammation, recovery load, or cardiometabolic stress.",
    low: "A low hsCRP is generally favourable and suggests low inflammatory burden.",
  },
  ferritin: {
    about: "Ferritin reflects stored iron available for oxygen transport and performance capacity.",
    high: "A high ferritin can rise with inflammation, liver stress, or excess iron stores.",
    low: "A low ferritin suggests depleted iron stores and can affect energy, endurance, and recovery.",
  },
  iron: {
    about: "Serum iron measures circulating iron available at the time of sampling.",
    high: "A high serum iron can appear with supplementation or altered iron handling.",
    low: "A low serum iron can indicate reduced intake, absorption, or increased demand.",
  },
  "free t3": {
    about: "Free T3 is the active thyroid hormone that supports metabolic rate and energy output.",
    high: "A high free T3 can suggest thyroid overactivity or replacement over-treatment.",
    low: "A low free T3 can be seen with low thyroid function, calorie deficit, or high stress load.",
  },
  "free t4": {
    about: "Free T4 is the circulating precursor thyroid hormone converted to active T3.",
    high: "A high free T4 may indicate thyroid over-replacement or hyperthyroid activity.",
    low: "A low free T4 may indicate reduced thyroid hormone production.",
  },
  tsh: {
    about: "TSH is the pituitary signal that regulates thyroid hormone production.",
    high: "A high TSH often suggests the thyroid is underactive and requiring stronger stimulation.",
    low: "A low TSH can occur with thyroid overactivity or thyroid hormone over-replacement.",
  },
  "white cell count": {
    about: "White cell count reflects overall immune-cell volume in circulation.",
    high: "A high white cell count can indicate infection, inflammation, stress response, or steroid effect.",
    low: "A low white cell count can occur after viral illness, with certain medicines, or bone marrow suppression.",
  },
  hba1c: {
    about: "HbA1c reflects average blood-glucose exposure over roughly the previous 8-12 weeks.",
    high: "A high HbA1c indicates higher average glucose and higher long-term metabolic risk.",
    low: "A low HbA1c is generally favourable unless symptoms suggest frequent hypoglycaemia.",
  },
  haemoglobin: {
    about: "Haemoglobin is the oxygen-carrying protein in red blood cells and supports performance capacity.",
    high: "A high haemoglobin can occur with dehydration, altitude exposure, or increased red-cell mass.",
    low: "A low haemoglobin suggests anaemia and can reduce oxygen delivery, stamina, and recovery.",
  },
  rbc: {
    about: "RBC count reflects total red-cell number and contributes to oxygen transport capacity.",
    high: "A high RBC count can occur with dehydration, altitude, or increased red-cell production.",
    low: "A low RBC count can indicate anaemia or reduced red-cell production.",
  },
  rdw: {
    about: "RDW reflects variation in red-cell size and helps characterise anaemia patterns.",
    high: "A high RDW can suggest mixed deficiencies, recent recovery from anaemia, or inflammatory effects.",
    low: "A low RDW is usually not clinically significant.",
  },
};

const SYSTEM_FALLBACK: Record<string, MarkerInsight> = {
  "Liver Function": {
    about: "This marker contributes to liver processing, detoxification, and metabolic workload insight.",
    high: "A high result can indicate increased hepatic or bile-flow stress and should be reviewed in panel context.",
    low: "A low result is often benign but should be interpreted with related liver markers.",
  },
  "Kidney Function": {
    about: "This marker contributes to kidney filtration and fluid-balance interpretation.",
    high: "A high result may suggest reduced clearance, dehydration, or increased metabolic load.",
    low: "A low result may indicate dilution, lower production, or reduced physiological demand.",
  },
  "Cardiovascular Health & Cholesterol": {
    about: "This marker contributes to lipid and cardiovascular risk profiling.",
    high: "A high result can indicate increased long-term cardiovascular risk depending on the full lipid pattern.",
    low: "A low result is often favourable, but interpretation depends on the wider clinical picture.",
  },
  "Vitamin & Nutrient Status": {
    about: "This marker reflects nutrient status relevant to energy, recovery, and immune function.",
    high: "A high result can occur with supplementation and should be interpreted with dosage and symptoms.",
    low: "A low result can indicate suboptimal nutrient availability affecting wellbeing and performance.",
  },
};

const DEFAULT_INSIGHT: MarkerInsight = {
  about: "This marker helps build your blood-test context and trend interpretation.",
  high: "A high result should be interpreted alongside related markers and your clinical context.",
  low: "A low result should be interpreted alongside related markers and your clinical context.",
};

export function getMarkerInsight(markerName: string): MarkerInsight {
  const normalized = normalizeMarkerName(markerName);
  const exact = MARKER_INSIGHTS[normalized];
  if (exact) return exact;

  const alias = normalized.replace(/\s+/g, " ").replace(/\(.*?\)/g, "").trim();
  const byAlias = MARKER_INSIGHTS[alias];
  if (byAlias) return byAlias;

  const systemFallback = SYSTEM_FALLBACK[getSystemForMarker(markerName)];
  return systemFallback ?? DEFAULT_INSIGHT;
}
