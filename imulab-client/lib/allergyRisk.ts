export type AllergyReactionOnset = "under_2h" | "two_to_24h" | "over_24h" | "unclear";
export type AllergyReactionPattern = "every_time" | "sometimes" | "single_event" | "unclear";
export type AllergyTriggerAmount = "trace_amount" | "normal_portion" | "large_portion" | "unclear";

export type ImmediateSymptom =
  | "hives_or_itch"
  | "lip_face_tongue_swelling"
  | "throat_tightness"
  | "wheeze_or_breathing_difficulty"
  | "dizziness_or_faint"
  | "vomiting_within_2h"
  | "itchy_mouth_only";

export type DelayedSymptom =
  | "bloating_or_wind"
  | "abdominal_pain"
  | "diarrhoea"
  | "constipation"
  | "reflux"
  | "eczema_flare"
  | "headache_or_fatigue";

export type AllergyCofactor = "exercise" | "alcohol" | "nsaids";

export type AllergyRiskClassification =
  | "urgent_review"
  | "higher_ige_pattern"
  | "higher_delayed_pattern"
  | "mixed_or_unclear_pattern"
  | "lower_probability_pattern";

export interface AllergyRiskAnswers {
  suspectedFood: string;
  onset: AllergyReactionOnset;
  pattern: AllergyReactionPattern;
  triggerAmount: AllergyTriggerAmount;
  immediateSymptoms: ImmediateSymptom[];
  delayedSymptoms: DelayedSymptom[];
  cofactors: AllergyCofactor[];
  hasAsthmaOrAtopy: boolean;
  improvedWithElimination: boolean;
  recurredWithReintroduction: boolean;
  previousEmergencyReaction: boolean;
}

export interface AllergyRiskAssessment {
  igeProbability: number;
  delayedProbability: number;
  confidence: "low" | "moderate" | "high";
  classification: AllergyRiskClassification;
  redFlags: string[];
  summary: string;
  nextSteps: string[];
}

const IMMEDIATE_SYMPTOM_WEIGHTS: Record<ImmediateSymptom, number> = {
  hives_or_itch: 14,
  lip_face_tongue_swelling: 18,
  throat_tightness: 24,
  wheeze_or_breathing_difficulty: 24,
  dizziness_or_faint: 26,
  vomiting_within_2h: 10,
  itchy_mouth_only: 8,
};

const DELAYED_SYMPTOM_WEIGHTS: Record<DelayedSymptom, number> = {
  bloating_or_wind: 16,
  abdominal_pain: 14,
  diarrhoea: 12,
  constipation: 10,
  reflux: 8,
  eczema_flare: 12,
  headache_or_fatigue: 8,
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function unique<T extends string>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function buildSummary(
  classification: AllergyRiskClassification,
  igeProbability: number,
  delayedProbability: number
): string {
  if (classification === "urgent_review") {
    return `Your answers include red-flag symptoms. Arrange urgent clinical review for suspected food allergy.`;
  }
  if (classification === "higher_ige_pattern") {
    return `Your symptom pattern is more consistent with an IgE-mediated allergy profile (${igeProbability}/100) than delayed intolerance patterns (${delayedProbability}/100).`;
  }
  if (classification === "higher_delayed_pattern") {
    return `Your answers are more consistent with delayed or non-IgE-type reactions (${delayedProbability}/100) than immediate IgE allergy patterns (${igeProbability}/100).`;
  }
  if (classification === "lower_probability_pattern") {
    return `Current answers suggest lower probability for a clear allergy pattern right now. Keep a symptom and food diary and review with your clinician if symptoms persist.`;
  }
  return `Your answers show a mixed pattern. A clinician-led allergy-focused history is recommended before any strict long-term food exclusion.`;
}

function buildNextSteps(
  classification: AllergyRiskClassification,
  redFlags: string[]
): string[] {
  if (classification === "urgent_review") {
    return [
      "If severe symptoms are present now (breathing difficulty, throat swelling, collapse), call emergency services immediately.",
      "Arrange urgent specialist allergy review and bring a food/symptom timeline.",
      "Do not self-test with broad commercial intolerance panels.",
    ];
  }

  if (classification === "higher_ige_pattern") {
    return [
      "Use an allergy-focused clinical history with a specialist before confirming diagnosis.",
      "Discuss targeted IgE testing and whether a supervised oral food challenge is required.",
      "Avoid unsupervised elimination of multiple foods.",
    ];
  }

  if (classification === "higher_delayed_pattern") {
    return [
      "Discuss a clinician-guided elimination and reintroduction protocol.",
      "If gut symptoms dominate, consider dietitian-led low FODMAP pathways.",
      "Review milk-ladder or reintroduction protocols only with clinical guidance.",
    ];
  }

  if (classification === "lower_probability_pattern") {
    return [
      "Track symptom timing, serving size, and co-factors for 2-4 weeks.",
      "Review with GP/allergy clinician if symptoms continue or escalate.",
      "Avoid long-term dietary restriction without specialist input.",
    ];
  }

  const caution =
    redFlags.length > 0
      ? "Red-flag symptoms were reported, so fast specialist review is still recommended."
      : "If symptoms escalate, seek urgent medical assessment.";
  return [
    "Take a structured allergy-focused history to separate immediate versus delayed mechanisms.",
    "Use targeted testing only where clinically indicated.",
    caution,
  ];
}

export function getDefaultAllergyRiskAnswers(): AllergyRiskAnswers {
  return {
    suspectedFood: "",
    onset: "unclear",
    pattern: "unclear",
    triggerAmount: "unclear",
    immediateSymptoms: [],
    delayedSymptoms: [],
    cofactors: [],
    hasAsthmaOrAtopy: false,
    improvedWithElimination: false,
    recurredWithReintroduction: false,
    previousEmergencyReaction: false,
  };
}

export function assessAllergyRisk(answers: AllergyRiskAnswers): AllergyRiskAssessment {
  let igeScore = 0;
  let delayedScore = 0;
  const redFlags: string[] = [];

  const immediateSymptoms = unique(answers.immediateSymptoms);
  const delayedSymptoms = unique(answers.delayedSymptoms);
  const cofactors = unique(answers.cofactors);

  if (answers.onset === "under_2h") {
    igeScore += 24;
  } else if (answers.onset === "two_to_24h") {
    igeScore += 4;
    delayedScore += 12;
  } else if (answers.onset === "over_24h") {
    delayedScore += 22;
  } else {
    igeScore += 3;
    delayedScore += 3;
  }

  if (answers.pattern === "every_time") {
    igeScore += 16;
    delayedScore += 10;
  } else if (answers.pattern === "sometimes") {
    igeScore += 8;
    delayedScore += 8;
  } else if (answers.pattern === "single_event") {
    igeScore += 2;
    delayedScore += 2;
  }

  if (answers.triggerAmount === "trace_amount") {
    igeScore += 18;
  } else if (answers.triggerAmount === "normal_portion") {
    igeScore += 9;
    delayedScore += 4;
  } else if (answers.triggerAmount === "large_portion") {
    delayedScore += 8;
  }

  for (const symptom of immediateSymptoms) {
    igeScore += IMMEDIATE_SYMPTOM_WEIGHTS[symptom];
  }

  for (const symptom of delayedSymptoms) {
    delayedScore += DELAYED_SYMPTOM_WEIGHTS[symptom];
  }

  if (immediateSymptoms.length === 0 && delayedSymptoms.length > 0) {
    delayedScore += 10;
  }

  if (answers.hasAsthmaOrAtopy) {
    igeScore += 8;
  }

  if (cofactors.length > 0) {
    igeScore += 4 * cofactors.length;
  }

  if (answers.improvedWithElimination) {
    igeScore += 5;
    delayedScore += 8;
  }

  if (answers.recurredWithReintroduction) {
    igeScore += 8;
    delayedScore += 8;
  }

  if (answers.previousEmergencyReaction) {
    igeScore += 28;
    redFlags.push("Previous emergency-type allergic reaction reported.");
  }

  if (
    immediateSymptoms.includes("throat_tightness") ||
    immediateSymptoms.includes("wheeze_or_breathing_difficulty")
  ) {
    redFlags.push("Airway/breathing symptoms reported after food exposure.");
  }

  if (immediateSymptoms.includes("dizziness_or_faint")) {
    redFlags.push("Circulatory symptoms (dizziness/fainting) reported.");
  }

  const igeProbability = clampScore(igeScore);
  const delayedProbability = clampScore(delayedScore);

  const answerDensity =
    immediateSymptoms.length +
    delayedSymptoms.length +
    (answers.pattern !== "unclear" ? 1 : 0) +
    (answers.triggerAmount !== "unclear" ? 1 : 0) +
    (answers.onset !== "unclear" ? 1 : 0);

  const scoreDelta = Math.abs(igeProbability - delayedProbability);
  const confidence: AllergyRiskAssessment["confidence"] =
    answerDensity >= 6 && scoreDelta >= 18
      ? "high"
      : answerDensity >= 4
        ? "moderate"
        : "low";

  let classification: AllergyRiskClassification = "mixed_or_unclear_pattern";

  if (redFlags.length > 0 && igeProbability >= 55) {
    classification = "urgent_review";
  } else if (igeProbability >= 65 && igeProbability >= delayedProbability + 10) {
    classification = "higher_ige_pattern";
  } else if (delayedProbability >= 60 && delayedProbability >= igeProbability + 10) {
    classification = "higher_delayed_pattern";
  } else if (igeProbability < 35 && delayedProbability < 35) {
    classification = "lower_probability_pattern";
  }

  return {
    igeProbability,
    delayedProbability,
    confidence,
    classification,
    redFlags,
    summary: buildSummary(classification, igeProbability, delayedProbability),
    nextSteps: buildNextSteps(classification, redFlags),
  };
}
