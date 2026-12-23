import type { ClientBiologicalSex, FemaleCyclePattern, HealthQuestionId, HealthScreening } from "./types";

/**
 * Safety questions asked before any supplement plan can be built.
 * DRAFT: the wording and options need sign-off from a qualified person before real members use them.
 */
export type HealthOption = { code: string; label: string };
export type HealthQuestion = {
  id: HealthQuestionId;
  title: string;
  help: string;
  /** More than one ordinary answer can be chosen. */
  multiple: boolean;
  options: HealthOption[];
  /** Choosing one of these opens a short text box. */
  detail: { codes: string[]; label: string } | null;
};

export const HEALTH_DETAIL_LIMIT = 200;
const NONE = "none";
const NOT_SAID = "prefer_not_to_say";
/** An answer that stands alone and replaces any other. */
const EXCLUSIVE = [NONE, NOT_SAID];
const notSaid: HealthOption = { code: NOT_SAID, label: "Prefer not to say" };

const questions: HealthQuestion[] = [
  {
    id: "allergies",
    title: "Do you have any allergies?",
    help: "Select all that apply. Supplements can contain these.",
    multiple: true,
    options: [
      { code: NONE, label: "No allergies" },
      { code: "milk", label: "Milk" },
      { code: "soya", label: "Soya" },
      { code: "gluten", label: "Gluten or wheat" },
      { code: "fish", label: "Fish" },
      { code: "shellfish", label: "Shellfish" },
      { code: "nuts", label: "Nuts" },
      { code: "peanuts", label: "Peanuts" },
      { code: "eggs", label: "Eggs" },
      { code: "other", label: "Something else" },
      notSaid,
    ],
    detail: { codes: ["other"], label: "What are you allergic to?" },
  },
  {
    id: "medicines",
    title: "Do you take any medicines?",
    help: "Include prescribed medicines, ones you buy yourself, and supplements you already take.",
    multiple: false,
    options: [{ code: NONE, label: "No" }, { code: "yes", label: "Yes" }, notSaid],
    detail: { codes: ["yes"], label: "Which ones?" },
  },
  {
    id: "pregnancy",
    title: "Are you pregnant or breastfeeding?",
    help: "Some supplements are not suitable at these times.",
    multiple: false,
    options: [
      { code: NONE, label: "No" },
      { code: "pregnant", label: "Pregnant" },
      { code: "trying", label: "Trying to become pregnant" },
      { code: "breastfeeding", label: "Breastfeeding" },
      notSaid,
    ],
    detail: null,
  },
  {
    id: "conditions",
    title: "Do you have any health conditions?",
    help: "Select all that apply.",
    multiple: true,
    options: [
      { code: NONE, label: "None" },
      { code: "kidney", label: "Kidney condition" },
      { code: "liver", label: "Liver condition" },
      { code: "heart", label: "Heart condition or high blood pressure" },
      { code: "diabetes", label: "Diabetes" },
      { code: "thyroid", label: "Thyroid condition" },
      { code: "bleeding", label: "Bleeding or clotting condition" },
      { code: "iron_overload", label: "Iron overload (haemochromatosis)" },
      { code: "digestive", label: "Stomach or bowel condition" },
      { code: "eating_disorder", label: "Eating disorder, now or in the past" },
      { code: "other", label: "Something else" },
      notSaid,
    ],
    detail: { codes: ["other"], label: "Which condition?" },
  },
];

export const emptyHealthScreening = (): HealthScreening => ({ answers: {}, details: {} });

/** The questions that apply to this person, in order. */
export function healthQuestionsFor(person: { biologicalSex?: ClientBiologicalSex; cyclePattern?: FemaleCyclePattern }): HealthQuestion[] {
  const askPregnancy = person.biologicalSex === "female" && person.cyclePattern !== "post_menopause";
  return questions.filter(question => question.id !== "pregnancy" || askPregnancy);
}

export const isHealthAnswered = (question: HealthQuestion, screening: HealthScreening): boolean =>
  (screening.answers[question.id]?.length ?? 0) > 0;

export function wantsDetail(question: HealthQuestion, screening: HealthScreening): boolean {
  const chosen = screening.answers[question.id] ?? [];
  return question.detail?.codes.some(code => chosen.includes(code)) ?? false;
}

export function chooseHealthOption(question: HealthQuestion, screening: HealthScreening, code: string): HealthScreening {
  const chosen = screening.answers[question.id] ?? [];
  let next: string[];
  if (chosen.includes(code)) next = chosen.filter(item => item !== code);
  else if (!question.multiple || EXCLUSIVE.includes(code)) next = [code];
  else next = [...chosen.filter(item => !EXCLUSIVE.includes(item)), code];
  return { ...screening, answers: { ...screening.answers, [question.id]: next } };
}

export const describeHealth = (question: HealthQuestion, screening: HealthScreening): string => {
  const labels = (screening.answers[question.id] ?? []).map(code => question.options.find(option => option.code === code)?.label ?? code);
  if (labels.length === 0) return "Not answered";
  const detail = wantsDetail(question, screening) ? screening.details[question.id]?.trim() : "";
  return detail ? `${labels.join(", ")}: ${detail}` : labels.join(", ");
};

/** Keeps only known answers, and drops text whose answer is no longer chosen. */
export function sanitizeHealthScreening(value: unknown, applicable: HealthQuestion[] = questions): HealthScreening | undefined {
  if (!value || typeof value !== "object") return undefined;
  const source = value as Partial<HealthScreening>;
  const result = emptyHealthScreening();
  for (const question of applicable) {
    const raw = source.answers?.[question.id];
    const known = Array.isArray(raw) ? question.options.map(option => option.code).filter(code => raw.includes(code)) : [];
    const alone = known.find(code => EXCLUSIVE.includes(code));
    // Contradictory stored answers are asked again. Guessing "none" could hide a risk.
    if (known.length === 0 || (known.length > 1 && (alone || !question.multiple))) continue;
    result.answers[question.id] = known;
    const detail = source.details?.[question.id];
    if (typeof detail === "string" && detail.trim() && wantsDetail(question, result)) result.details[question.id] = detail.trim().slice(0, HEALTH_DETAIL_LIMIT);
  }
  return Object.keys(result.answers).length > 0 ? result : undefined;
}
