import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../../auth/AuthContext";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { theme } from "../../../lib/theme";
import type {
  ClientBiologicalSex,
  ClientDietStyle,
  ClientOnboardingProfile,
  ClientPrimarySport,
  ClientWearableProvider,
  FemaleContraceptionStatus,
  FemaleCyclePattern,
} from "../../../lib/types";
import {
  ageYearsFromDateOfBirthIso,
  getClientOnboardingProfile,
  saveClientOnboardingProfile,
} from "../../../services/clientOnboarding";
import { logOnboardingPolicyAcceptance } from "../../../services/api";

type SetupStep =
  | "privacy"
  | "dob"
  | "biological_sex"
  | "body_metrics"
  | "cycle_pattern"
  | "cycle_length"
  | "cycle_day_now"
  | "irregular_cycle_info"
  | "contraception"
  | "post_menopause_info"
  | "cycle_symptoms"
  | "primary_sport"
  | "diet_style"
  | "goals"
  | "issues"
  | "notes"
  | "wearable_interest"
  | "wearable_providers"
  | "wearable_sharing"
  | "consent";

type UnitSystem = "metric" | "imperial";
type WearableSetupIntent = "setup_now" | "setup_later" | "not_now";

const sexOptions: { value: ClientBiologicalSex; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];

const cyclePatternOptions: { value: FemaleCyclePattern; label: string }[] = [
  { value: "regular", label: "Regular" },
  { value: "irregular", label: "Irregular" },
  { value: "post_menopause", label: "Post-menopause" },
  { value: "no_cycle", label: "No cycle" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const contraceptionOptions: { value: FemaleContraceptionStatus; label: string }[] = [
  { value: "none", label: "None" },
  { value: "hormonal", label: "Hormonal" },
  { value: "non_hormonal", label: "Non-hormonal" },
  { value: "unsure", label: "Unsure" },
];

const sportOptions: { value: ClientPrimarySport; label: string }[] = [
  { value: "hyrox", label: "HYROX" },
  { value: "running", label: "Running" },
  { value: "cycling", label: "Cycling" },
  { value: "triathlon", label: "Triathlon" },
  { value: "crossfit", label: "CrossFit" },
  { value: "strength_training", label: "Strength training" },
  { value: "football", label: "Football" },
  { value: "rugby", label: "Rugby" },
  { value: "combat_sports", label: "Combat sports" },
  { value: "general_fitness", label: "General fitness" },
  { value: "swimming", label: "Swimming" },
  { value: "skiing", label: "Skiing" },
  { value: "endurance", label: "Endurance" },
];

const dietOptions: { value: ClientDietStyle; label: string }[] = [
  { value: "balanced", label: "Balanced" },
  { value: "keto", label: "Keto" },
  { value: "low_carb", label: "Low carb" },
  { value: "high_carb", label: "High carb" },
  { value: "mediterranean", label: "Mediterranean" },
  { value: "plant_focused", label: "Plant-focused" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "pescatarian", label: "Pescatarian" },
  { value: "carnivore", label: "Carnivore" },
  { value: "gluten_free", label: "Gluten-free" },
  { value: "dairy_free", label: "Dairy-free" },
  { value: "intermittent_fasting", label: "Intermittent fasting" },
  { value: "other", label: "Other" },
];

const goalOptions = [
  "Improve energy",
  "Improve recovery",
  "Improve body composition",
  "Improve endurance",
  "Improve strength/power",
  "Improve sleep quality",
  "Reduce inflammation markers",
  "Improve hormone balance",
  "Other",
];

const issueOptions = [
  "Nothing right now",
  "Low energy",
  "Poor sleep",
  "Slow recovery",
  "Digestive issues",
  "Stress/load management",
  "Performance plateau",
  "Low iron/ferritin history",
  "Cycle-related symptoms",
];

const femaleSymptomOptions = [
  "PMS",
  "Painful periods",
  "Heavy bleeding",
  "Low energy around cycle",
  "Mood changes",
  "Sleep disruption",
];

const wearableIntentOptions: { value: WearableSetupIntent; label: string }[] = [
  { value: "setup_now", label: "Yes, set up now" },
  { value: "setup_later", label: "Yes, I will set up later" },
  { value: "not_now", label: "No, not right now" },
];

const wearableProviderOptions: { value: ClientWearableProvider; label: string }[] = [
  { value: "garmin", label: "Garmin Connect — integration pending" },
  { value: "apple_health", label: "Apple Health" },
  { value: "health_connect", label: "Android Health Connect" },
];

const OPTIONAL_STEPS: SetupStep[] = [
  "body_metrics",
  "cycle_symptoms",
  "issues",
  "notes",
  "goals",
  "primary_sport",
  "diet_style",
  "post_menopause_info",
  "irregular_cycle_info",
];

type DraftState = {
  privacyAccepted: boolean;
  /** User scrolled the policy text to the end before agreeing. */
  privacyPolicyReadToEnd: boolean;
  dobDay: string;
  dobMonth: string;
  dobYear: string;
  biologicalSex?: ClientBiologicalSex;
  heightUnit: UnitSystem;
  heightCm: string;
  heightFeet: string;
  heightInches: string;
  weightUnit: UnitSystem;
  weightKg: string;
  /** UK imperial: whole stones + pounds (0–13). */
  weightStones: string;
  weightPoundsUk: string;
  cyclePattern?: FemaleCyclePattern;
  averageCycleLengthDays: string;
  currentCycleDay: string;
  knowCurrentCycleDay: boolean;
  contraceptionStatus?: FemaleContraceptionStatus;
  contraceptionDetail: string;
  irregularCycleNotes: string;
  postMenopauseNotes: string;
  cycleSymptoms: string[];
  primarySport?: ClientPrimarySport;
  dietStyle?: ClientDietStyle;
  dietStyleOther: string;
  goals: string[];
  goalNotesOther: string;
  mainIssues: string[];
  issuesFreeText: string;
  notes: string;
  wearableIntent?: WearableSetupIntent;
  wearableProviders: ClientWearableProvider[];
  wearableConsentToShare: boolean;
  consentChecked: boolean;
};

function toggleArrayValue<T extends string>(items: T[], value: T): T[] {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

function parseOptionalNumber(value: string): number | undefined {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  if (parsed <= 0) return undefined;
  return parsed;
}

function parsePositiveInteger(value: string): number | undefined {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  const integer = Math.floor(parsed);
  if (integer <= 0) return undefined;
  return integer;
}

function parseNonNegativeNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed.length) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return undefined;
  if (parsed < 0) return undefined;
  return parsed;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** UK entry DD / MM / YYYY → ISO `YYYY-MM-DD`. */
function parseUkDobToIso(day: string, month: string, year: string): string | null {
  const d = Number.parseInt(day.trim(), 10);
  const m = Number.parseInt(month.trim(), 10);
  const y = Number.parseInt(year.trim(), 10);
  if (!Number.isFinite(d) || !Number.isFinite(m) || !Number.isFinite(y)) return null;
  if (y < 1900 || y > 2100) return null;
  if (m < 1 || m > 12) return null;
  if (d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function splitUkFromIso(iso: string | undefined): { d: string; m: string; y: string } {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return { d: "", m: "", y: "" };
  const [y, m, d] = iso.split("-");
  return { d: String(Number(d)), m: String(Number(m)), y };
}

function stonesAndPoundsFromTotalLb(totalLb: number): { st: string; lb: string } {
  if (!Number.isFinite(totalLb) || totalLb <= 0) return { st: "", lb: "" };
  const st = Math.floor(totalLb / 14);
  const lb = totalLb - st * 14;
  const lbRounded = Math.round(lb * 10) / 10;
  return {
    st: String(st),
    lb: lbRounded === Math.floor(lbRounded) ? String(Math.floor(lbRounded)) : String(lbRounded),
  };
}

function imperialHeightFromCm(cm?: number): { feet: string; inches: string } {
  if (typeof cm !== "number" || !Number.isFinite(cm) || cm <= 0) {
    return { feet: "", inches: "" };
  }

  let totalInches = Math.round(cm / 2.54);
  if (totalInches <= 0) return { feet: "", inches: "" };
  const feet = Math.floor(totalInches / 12);
  totalInches -= feet * 12;
  return { feet: String(feet), inches: String(totalInches) };
}

function cmFromImperialHeight(feetValue: string, inchesValue: string): number | undefined {
  const feet = parseNonNegativeNumber(feetValue) ?? 0;
  const inches = parseNonNegativeNumber(inchesValue) ?? 0;
  const totalInches = feet * 12 + inches;
  if (totalInches <= 0) return undefined;
  return Number((totalInches * 2.54).toFixed(1));
}

function kgFromStonesAndPounds(stones: string, pounds: string): number | undefined {
  const st = parseNonNegativeNumber(stones) ?? 0;
  const lb = parseNonNegativeNumber(pounds) ?? 0;
  const totalLb = st * 14 + Math.min(lb, 13.999);
  if (totalLb <= 0) return undefined;
  return Number((totalLb * 0.45359237).toFixed(1));
}

function normalizedHeightCm(draft: DraftState): number | undefined {
  if (draft.heightUnit === "metric") {
    return parseOptionalNumber(draft.heightCm);
  }
  return cmFromImperialHeight(draft.heightFeet, draft.heightInches);
}

function normalizedWeightKg(draft: DraftState): number | undefined {
  if (draft.weightUnit === "metric") {
    return parseOptionalNumber(draft.weightKg);
  }
  return kgFromStonesAndPounds(draft.weightStones, draft.weightPoundsUk);
}

function getWearableIntent(profile: ClientOnboardingProfile | null): WearableSetupIntent | undefined {
  if (!profile?.wearablePreferences) return undefined;
  if (!profile.wearablePreferences.connectWearables) return "not_now";
  if (profile.wearablePreferences.setupTiming === "now") return "setup_now";
  return "setup_later";
}

function buildDraft(profile: ClientOnboardingProfile | null): DraftState {
  const biologicalSex =
    profile?.biologicalSex === "female" || profile?.biologicalSex === "male"
      ? profile.biologicalSex
      : undefined;
  const cyclePattern =
    profile?.femaleHealth?.cyclePattern === "regular" ||
    profile?.femaleHealth?.cyclePattern === "irregular" ||
    profile?.femaleHealth?.cyclePattern === "post_menopause" ||
    profile?.femaleHealth?.cyclePattern === "no_cycle" ||
    profile?.femaleHealth?.cyclePattern === "prefer_not_to_say"
      ? profile.femaleHealth.cyclePattern
      : undefined;
  const imperialHeight = imperialHeightFromCm(profile?.heightCm);
  const wearableProviders = profile?.wearablePreferences?.providers ?? [];

  const dobFromIso = profile?.dateOfBirthIso
    ? splitUkFromIso(profile.dateOfBirthIso)
    : null;
  const dobFromLegacyAge =
    !dobFromIso &&
    typeof profile?.age === "number" &&
    profile.age >= 16 &&
    Number.isFinite(profile.age)
      ? {
          d: "1",
          m: "1",
          y: String(new Date().getFullYear() - profile.age),
        }
      : null;
  const dob = dobFromIso ?? dobFromLegacyAge ?? { d: "", m: "", y: "" };

  const totalLbFromKg =
    typeof profile?.weightKg === "number" && profile.weightKg > 0
      ? profile.weightKg / 0.45359237
      : 0;
  const stLb = stonesAndPoundsFromTotalLb(totalLbFromKg);

  return {
    privacyAccepted: false,
    privacyPolicyReadToEnd: false,
    dobDay: dob.d,
    dobMonth: dob.m,
    dobYear: dob.y,
    biologicalSex,
    heightUnit: "metric",
    heightCm: profile?.heightCm ? String(profile.heightCm) : "",
    heightFeet: imperialHeight.feet,
    heightInches: imperialHeight.inches,
    weightUnit: "metric",
    weightKg: profile?.weightKg ? String(profile.weightKg) : "",
    weightStones: stLb.st,
    weightPoundsUk: stLb.lb,
    cyclePattern,
    averageCycleLengthDays: profile?.femaleHealth?.averageCycleLengthDays
      ? String(profile.femaleHealth.averageCycleLengthDays)
      : "",
    currentCycleDay: profile?.femaleHealth?.currentCycleDay
      ? String(profile.femaleHealth.currentCycleDay)
      : "",
    knowCurrentCycleDay: Boolean(profile?.femaleHealth?.currentCycleDay),
    contraceptionStatus: profile?.femaleHealth?.contraceptionStatus,
    contraceptionDetail: profile?.femaleHealth?.contraceptionDetail ?? "",
    irregularCycleNotes: profile?.femaleHealth?.irregularCycleNotes ?? "",
    postMenopauseNotes: profile?.femaleHealth?.postMenopauseNotes ?? "",
    cycleSymptoms: profile?.femaleHealth?.cycleSymptoms ?? [],
    primarySport: profile?.primarySport,
    dietStyle: profile?.dietStyle,
    dietStyleOther: profile?.dietStyleOther ?? "",
    goals: profile?.goals ?? [],
    goalNotesOther: profile?.goalNotesOther ?? "",
    mainIssues: profile?.mainIssues ?? [],
    issuesFreeText: profile?.issuesFreeText ?? "",
    notes: profile?.notes ?? "",
    wearableIntent: getWearableIntent(profile),
    wearableProviders: wearableProviders.filter(
      (provider): provider is ClientWearableProvider =>
        provider === "garmin" || provider === "apple_health" || provider === "health_connect"
    ),
    wearableConsentToShare: Boolean(profile?.wearablePreferences?.consentToShare),
    consentChecked: Boolean(profile?.completedAt),
  };
}

function buildStepFlow(draft: DraftState): SetupStep[] {
  const isFemaleFlow = draft.biologicalSex === "female";
  const flow: SetupStep[] = ["privacy", "dob", "biological_sex", "body_metrics"];

  if (isFemaleFlow) {
    flow.push("cycle_pattern");
    if (draft.cyclePattern === "regular") {
      flow.push("cycle_length");
    }
    if (draft.cyclePattern === "regular") {
      flow.push("cycle_day_now");
    }
    if (draft.cyclePattern === "irregular") {
      flow.push("irregular_cycle_info");
    }
    if (draft.cyclePattern === "post_menopause") {
      flow.push("post_menopause_info");
    }
    if (draft.cyclePattern === "no_cycle") {
      flow.push("contraception");
    }
    if (
      draft.cyclePattern &&
      draft.cyclePattern !== "post_menopause" &&
      draft.cyclePattern !== "prefer_not_to_say"
    ) {
      flow.push("cycle_symptoms");
    }
  }

  flow.push(
    "primary_sport",
    "diet_style",
    "goals",
    "issues",
    "notes",
    "wearable_interest"
  );

  if (draft.wearableIntent === "setup_now" || draft.wearableIntent === "setup_later") {
    flow.push("wearable_providers", "wearable_sharing");
  }

  flow.push(
    "consent"
  );
  return flow;
}

function isStepComplete(step: SetupStep, draft: DraftState): boolean {
  switch (step) {
    case "privacy":
      return draft.privacyAccepted;
    case "dob": {
      const iso = parseUkDobToIso(draft.dobDay, draft.dobMonth, draft.dobYear);
      if (!iso) return false;
      const age = ageYearsFromDateOfBirthIso(iso);
      return typeof age === "number" && age >= 16;
    }
    case "biological_sex":
      return draft.biologicalSex === "female" || draft.biologicalSex === "male";
    case "body_metrics":
      return true;
    case "cycle_pattern":
      return Boolean(draft.cyclePattern);
    case "cycle_length":
      if (draft.cyclePattern === "regular") {
        return Boolean(parsePositiveInteger(draft.averageCycleLengthDays));
      }
      return true;
    case "cycle_day_now":
      if (draft.cyclePattern !== "regular") return true;
      if (!draft.knowCurrentCycleDay) return true;
      const cycleLength = parsePositiveInteger(draft.averageCycleLengthDays);
      const currentDay = parsePositiveInteger(draft.currentCycleDay);
      if (!currentDay) return false;
      if (!cycleLength) return true;
      return currentDay <= cycleLength;
    case "irregular_cycle_info":
      return true;
    case "contraception":
      if (draft.cyclePattern !== "no_cycle") return true;
      return Boolean(draft.contraceptionStatus);
    case "post_menopause_info":
      return true;
    case "cycle_symptoms":
      return true;
    case "primary_sport":
      return true;
    case "diet_style":
      return true;
    case "goals":
      return true;
    case "issues":
      return true;
    case "notes":
      return true;
    case "wearable_interest":
      return Boolean(draft.wearableIntent);
    case "wearable_providers":
      if (draft.wearableIntent !== "setup_now" && draft.wearableIntent !== "setup_later") {
        return true;
      }
      return draft.wearableProviders.length > 0;
    case "wearable_sharing":
      if (draft.wearableIntent !== "setup_now" && draft.wearableIntent !== "setup_later") {
        return true;
      }
      return draft.wearableConsentToShare;
    case "consent":
      return draft.consentChecked;
    default:
      return true;
  }
}

function findFirstIncompleteStep(steps: SetupStep[], draft: DraftState): number {
  const stepIndex = steps.findIndex((step) => !isStepComplete(step, draft));
  if (stepIndex === -1) {
    return Math.max(0, steps.length - 1);
  }
  return stepIndex;
}

function getValidationMessage(
  step: SetupStep,
  draft: DraftState
): { title: string; body: string } | null {
  switch (step) {
    case "privacy":
      if (!draft.privacyPolicyReadToEnd) {
        return {
          title: "Read the policy",
          body: "Scroll through the text above, or tap “I’ve finished reading”, then tick to agree.",
        };
      }
      if (!draft.privacyAccepted) {
        return {
          title: "Agreement required",
          body: "Tick the box to confirm you agree to the privacy policy and terms.",
        };
      }
      return null;
    case "dob":
      return {
        title: "Date of birth required",
        body: "Enter a valid date of birth (day, month, year). You must be 16 or over.",
      };
    case "biological_sex":
      return {
        title: "Selection needed",
        body: "Choose biological sex so we can personalise interpretation.",
      };
    case "cycle_pattern":
      return { title: "Cycle details", body: "Select your cycle pattern." };
    case "cycle_length":
      return {
        title: "Cycle length required",
        body: "Enter your average cycle length in days.",
      };
    case "cycle_day_now":
      return {
        title: "Cycle day required",
        body: "If you know your cycle day, select one from the list.",
      };
    case "irregular_cycle_info":
      return null;
    case "contraception":
      return { title: "Contraception", body: "Select contraception status." };
    case "post_menopause_info":
      return null;
    case "primary_sport":
      return null;
    case "diet_style":
      return null;
    case "goals":
      return null;
    case "wearable_interest":
      return {
        title: "Wearable setup",
        body: "Choose whether you want to connect wearables now, later, or skip.",
      };
    case "wearable_providers":
      return {
        title: "Provider selection",
        body: "Select at least one wearable provider you use.",
      };
    case "wearable_sharing":
      return {
        title: "Sharing consent",
        body: "Confirm wearable data sharing so we can personalise your insights.",
      };
    case "consent":
      return {
        title: "Confirmation required",
        body: "Please confirm your details are accurate.",
      };
    default:
      return null;
  }
}

/** Scrollable policy body — user must reach the end before the consent control is enabled. */
const ONBOARDING_POLICY_SCROLL_TEXT = `
IMULAB — Privacy, data protection & health information notice

This notice supplements our Terms of Service. It is designed to meet UK GDPR, the Data Protection Act 2018, and expectations for health-related information. It is not legal advice.

1. Data controller
IMULAB (as described in our Terms) is the controller of personal data processed through this app, unless we tell you otherwise for a specific service.

2. Categories of personal data
We may process: account and contact details; profile and lifestyle information you choose to provide (including date of birth, body metrics, cycle-related context where relevant, and goals); blood test and marker data you or your clinician upload; wearable-derived metrics if you connect a device; usage, support, and technical logs needed to operate and secure the service.

3. Special category (health) data
Some information you provide is health data under UK GDPR Article 9. Where we rely on consent for this category, we will ask clearly. Where another Article 9 condition applies (for example substantial public interest in the health sector, or health or social care purposes as defined in law), we will document that in our records.

4. Purposes and lawful bases (Article 6)
We process personal data to: provide the app and your account (contract and legitimate interests); link you with practitioners you choose (contract and consent); personalise ranges and guidance (contract, consent where needed, legitimate interests); comply with law (legal obligation); detect abuse and secure the platform (legitimate interests). We do not sell your health data.

5. Wearables and platform connections
If you connect an available provider such as Apple Health or Google Health Connect, that platform controls what leaves its environment. Garmin integration is pending and cannot currently be connected. IMULAB only receives categories you approve in the platform and the additional sharing choices you confirm in-app. You can disconnect at any time; some historical data may remain subject to retention rules below.

6. Recipients and processors
We use carefully vetted service providers (hosting, authentication, analytics where applicable) under written contracts requiring appropriate safeguards. Practitioners you explicitly link to may receive data only within the scopes you set.

7. International transfers
If personal data is processed outside the UK/EEA, we use mechanisms recognised under UK law (for example the UK International Data Transfer Agreement or adequacy regulations) unless an exception applies.

8. Retention
We retain data only as long as needed to provide the service, meet regulatory and clinical record-keeping duties where applicable, and defend legal claims, then delete or anonymise in line with our retention schedule.

9. Your rights (UK GDPR)
You may request access, rectification, erasure, restriction, data portability, and to object to processing based on legitimate interests. You may withdraw consent for consent-based processing without affecting prior lawful processing. To exercise rights, contact us using the details below. You may complain to the ICO (UK) at ico.org.uk or by phone; we ask that you contact us first so we can help.

10. Security
We apply technical and organisational measures appropriate to the risk, including access controls, logging, and encryption in transit where appropriate. No system is perfectly secure; please protect your device and credentials.

11. Children
The service is not directed at anyone under 16. Do not use IMULAB if you are under 16.

12. Automated decisions
We do not make solely automated decisions with legal or similarly significant effects on you without human review where required by law.

13. Changes
We may update this notice. Material changes will be highlighted in the app.

14. Data Protection Officer & contact
Data Protection Officer: DPO@imulab.co

Postal: IMULAB, Life Sciences and Innovation Centre, Inverness Campus, Inverness, IV2 5NA, United Kingdom.

Telephone: 0345 0678 123

By ticking “I agree” below, you confirm that you have read this notice and our Terms of Service and agree to them where acceptance is required.
`.trim();

export default function ClientOnboardingScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const policyLoggedRef = useRef(false);
  const [sportSearch, setSportSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [buildingProfile, setBuildingProfile] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState>(() => buildDraft(null));

  const flowSteps = buildStepFlow(draft);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!user) return;
      const existing = await getClientOnboardingProfile(user.id);
      if (!active) return;

      const nextDraft = buildDraft(existing);
      const nextFlow = buildStepFlow(nextDraft);
      setDraft(nextDraft);
      setStepIndex(findFirstIncompleteStep(nextFlow, nextDraft));
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (stepIndex <= flowSteps.length - 1) return;
    setStepIndex(Math.max(flowSteps.length - 1, 0));
  }, [flowSteps.length, stepIndex]);

  useEffect(() => {
    if (!draft.knowCurrentCycleDay) return;
    const cycleLength = parsePositiveInteger(draft.averageCycleLengthDays);
    const currentDay = parsePositiveInteger(draft.currentCycleDay);
    if (!cycleLength || !currentDay) return;
    if (currentDay <= cycleLength) return;

    setDraft((prev) => ({
      ...prev,
      currentCycleDay: "",
    }));
  }, [
    draft.averageCycleLengthDays,
    draft.currentCycleDay,
    draft.knowCurrentCycleDay,
  ]);

  const normalizedStepIndex = Math.max(0, Math.min(stepIndex, flowSteps.length - 1));
  const currentStep = flowSteps[normalizedStepIndex] ?? "dob";
  const isFinalStep = normalizedStepIndex === flowSteps.length - 1;
  const isCurrentStepOptional = OPTIONAL_STEPS.includes(currentStep);
  const progressPercent = ((normalizedStepIndex + 1) / flowSteps.length) * 100;

  if (!user) {
    return (
      <ScreenScaffold>
        <Text style={styles.heroTitle}>Let&apos;s get you set up</Text>
        <Text style={styles.heroSubtitle}>Sign in first to continue setup.</Text>
      </ScreenScaffold>
    );
  }

  async function saveProfile(markComplete: boolean) {
    if (!user) {
      throw new Error("You need to be signed in to save setup details.");
    }

    const heightCm = normalizedHeightCm(draft);
    const weightKg = normalizedWeightKg(draft);
    const wearableSetupTiming =
      draft.wearableIntent === "setup_now"
        ? "now"
        : draft.wearableIntent === "setup_later"
          ? "later"
          : undefined;

    const dobIso = parseUkDobToIso(draft.dobDay, draft.dobMonth, draft.dobYear);
    const ageYears = dobIso ? ageYearsFromDateOfBirthIso(dobIso) : undefined;

    await saveClientOnboardingProfile(
      user.id,
      {
        age: ageYears,
        dateOfBirthIso: dobIso ?? undefined,
        biologicalSex: draft.biologicalSex,
        heightCm,
        weightKg,
        femaleHealth:
          draft.biologicalSex === "female"
            ? {
                cyclePattern: draft.cyclePattern ?? "prefer_not_to_say",
                averageCycleLengthDays:
                  draft.cyclePattern === "regular"
                    ? parsePositiveInteger(draft.averageCycleLengthDays)
                    : undefined,
                currentCycleDay:
                  draft.cyclePattern === "regular" && draft.knowCurrentCycleDay
                    ? parsePositiveInteger(draft.currentCycleDay)
                    : undefined,
                contraceptionStatus:
                  draft.cyclePattern === "no_cycle" ? draft.contraceptionStatus ?? "unsure" : "unsure",
                contraceptionDetail:
                  draft.cyclePattern === "no_cycle"
                    ? draft.contraceptionDetail.trim() || undefined
                    : undefined,
                irregularCycleNotes:
                  draft.cyclePattern === "irregular"
                    ? draft.irregularCycleNotes.trim() || undefined
                    : undefined,
                postMenopauseNotes:
                  draft.cyclePattern === "post_menopause"
                    ? draft.postMenopauseNotes.trim() || undefined
                    : undefined,
                cycleSymptoms:
                  draft.cyclePattern &&
                  draft.cyclePattern !== "post_menopause" &&
                  draft.cyclePattern !== "prefer_not_to_say"
                    ? draft.cycleSymptoms
                    : [],
              }
            : undefined,
        primarySport: draft.primarySport,
        dietStyle: draft.dietStyle,
        dietStyleOther:
          draft.dietStyle === "other" ? draft.dietStyleOther.trim() || undefined : undefined,
        wearablePreferences:
          draft.wearableIntent == null
            ? undefined
            : {
                connectWearables: draft.wearableIntent !== "not_now",
                providers:
                  draft.wearableIntent === "not_now" ? [] : draft.wearableProviders,
                consentToShare:
                  draft.wearableIntent === "not_now" ? false : draft.wearableConsentToShare,
                setupTiming: wearableSetupTiming,
              },
        goals: draft.goals,
        goalNotesOther: draft.goalNotesOther.trim() || undefined,
        mainIssues: draft.mainIssues.filter((issue) => issue !== "Nothing right now"),
        issuesFreeText: draft.issuesFreeText.trim() || undefined,
        notes: draft.notes.trim() || undefined,
      },
      { markComplete }
    );
  }

  async function handleNext() {
    if (!currentStep || !user) return;

    const treatingBuildAsConsent = isFinalStep && currentStep === "consent";
    if (!treatingBuildAsConsent && !isStepComplete(currentStep, draft)) {
      const validation = getValidationMessage(currentStep, draft);
      const message = validation?.body ?? "Please complete this step to continue.";
      setStepError(message);
      if (Platform.OS !== "web") {
        Alert.alert(validation?.title ?? "Almost there", message);
      }
      return;
    }

    setStepError(null);

    if (!isFinalStep) {
      setStepIndex((prev) => Math.min(prev + 1, flowSteps.length - 1));
      void saveProfile(false).catch((error) => {
        const message =
          error instanceof Error ? error.message : "Please try again.";
        setStepError(message);
        Alert.alert("Unable to save", message);
      });
      return;
    }

    if (currentStep === "consent" && !draft.consentChecked) {
      setDraft((prev) => ({ ...prev, consentChecked: true }));
    }

    setSaving(true);
    setBuildingProfile(true);
    try {
      await saveProfile(true);
      router.replace("/");
    } catch (error) {
      setBuildingProfile(false);
      const message =
        error instanceof Error ? error.message : "Please try again.";
      setStepError(message);
      Alert.alert("Unable to continue", message);
    } finally {
      setSaving(false);
    }
  }

  function handleBack() {
    if (saving || normalizedStepIndex === 0) return;
    setStepError(null);
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }

  function handlePolicyScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const threshold = 48;
    const maxScroll = Math.max(0, contentSize.height - layoutMeasurement.height);
    const atBottom =
      maxScroll <= threshold || contentOffset.y >= maxScroll - threshold;
    if (atBottom) {
      setDraft((prev) =>
        prev.privacyPolicyReadToEnd ? prev : { ...prev, privacyPolicyReadToEnd: true }
      );
    }
  }

  function renderOption(
    label: string,
    selected: boolean,
    onPress: () => void,
    accent?: string
  ) {
    return (
      <TouchableOpacity
        key={label}
        style={[styles.optionButton, selected && styles.optionButtonActive]}
        onPress={onPress}
        activeOpacity={0.86}
      >
        <Text style={[styles.optionText, selected && styles.optionTextActive]}>{label}</Text>
        <View
          style={[
            styles.optionIndicator,
            selected && styles.optionIndicatorActive,
            accent ? { borderColor: accent, backgroundColor: accent } : null,
          ]}
        >
          {selected ? <Text style={styles.optionIndicatorCheck}>✓</Text> : null}
        </View>
      </TouchableOpacity>
    );
  }

  function renderStepContent(step: SetupStep) {
    switch (step) {
      case "privacy":
        return (
          <View
            style={[
              styles.privacyStep,
              { paddingBottom: Math.max(insets.bottom, 24) + theme.spacing.md },
            ]}
          >
            <View>
              <Text style={styles.privacyEyebrow}>IMULAB</Text>
              <Text style={styles.privacyTitle}>Your data. Your control.</Text>
              <Text style={styles.privacySubtitle}>
                Scroll the notice, tick to agree, then tap Continue.
              </Text>
            </View>

            <View style={styles.policyScrollFrame}>
              <ScrollView
                style={styles.policyScroll}
                contentContainerStyle={styles.policyScrollContent}
                onScroll={handlePolicyScroll}
                scrollEventThrottle={16}
                nestedScrollEnabled
                showsVerticalScrollIndicator
              >
                <Text style={styles.policyScrollText}>{ONBOARDING_POLICY_SCROLL_TEXT}</Text>
              </ScrollView>
              {!draft.privacyPolicyReadToEnd ? (
                <Text style={styles.policyScrollHint}>Scroll to the end, or tap below.</Text>
              ) : (
                <Text style={styles.policyScrollReady}>You can confirm below.</Text>
              )}
              {!draft.privacyPolicyReadToEnd ? (
                <TouchableOpacity
                  style={styles.policyReadButton}
                  onPress={() =>
                    setDraft((prev) => ({ ...prev, privacyPolicyReadToEnd: true }))
                  }
                  activeOpacity={0.86}
                >
                  <Text style={styles.policyReadButtonText}>I&apos;ve finished reading</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.privacyConsentRow,
                draft.privacyAccepted && styles.privacyConsentRowActive,
              ]}
              onPress={() => {
                setStepError(null);
                setDraft((prev) => {
                  const next = !prev.privacyAccepted;
                  return {
                    ...prev,
                    privacyPolicyReadToEnd: true,
                    privacyAccepted: next,
                  };
                });
                if (!draft.privacyAccepted && user && !policyLoggedRef.current) {
                  policyLoggedRef.current = true;
                  void logOnboardingPolicyAcceptance(user.id);
                }
              }}
              activeOpacity={0.86}
            >
              <View
                style={[
                  styles.privacyConsentCheckbox,
                  draft.privacyAccepted && styles.privacyConsentCheckboxActive,
                ]}
              >
                {draft.privacyAccepted ? (
                  <Text style={styles.privacyConsentTick}>✓</Text>
                ) : null}
              </View>
              <Text style={styles.privacyConsentText}>
                I have read and agree to the privacy policy and terms of service.
              </Text>
            </TouchableOpacity>

            {stepError && currentStep === "privacy" ? (
              <Text style={styles.stepErrorText}>{stepError}</Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue"
              hitSlop={8}
              style={[
                styles.primaryButton,
                styles.privacyContinueButton,
                saving && styles.primaryButtonDisabled,
              ]}
              onPress={() => void handleNext()}
            >
              <Text style={styles.primaryButtonText}>Continue</Text>
            </Pressable>
          </View>
        );

      case "dob":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>What is your date of birth?</Text>
            <Text style={styles.questionSubtitle}>
              We use this to calibrate blood-marker ranges.
            </Text>
            <View style={styles.dobRow}>
              <TextInput
                style={[styles.input, styles.dobField]}
                placeholder="DD"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="number-pad"
                maxLength={2}
                value={draft.dobDay}
                onChangeText={(value) =>
                  setDraft((prev) => ({ ...prev, dobDay: value.replace(/\D/g, "") }))
                }
              />
              <Text style={styles.dobSlash}>/</Text>
              <TextInput
                style={[styles.input, styles.dobField]}
                placeholder="MM"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="number-pad"
                maxLength={2}
                value={draft.dobMonth}
                onChangeText={(value) =>
                  setDraft((prev) => ({ ...prev, dobMonth: value.replace(/\D/g, "") }))
                }
              />
              <Text style={styles.dobSlash}>/</Text>
              <TextInput
                style={[styles.input, styles.dobField]}
                placeholder="YYYY"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="number-pad"
                maxLength={4}
                value={draft.dobYear}
                onChangeText={(value) =>
                  setDraft((prev) => ({ ...prev, dobYear: value.replace(/\D/g, "") }))
                }
              />
            </View>
          </View>
        );

      case "biological_sex":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>What is your biological sex?</Text>
            <Text style={styles.questionSubtitle}>
              This helps tailor hormone and blood marker interpretation.
            </Text>
            <View style={styles.optionStack}>
              {sexOptions.map((option) =>
                renderOption(option.label, draft.biologicalSex === option.value, () =>
                  setDraft((prev) => {
                    if (option.value === "female") {
                      return { ...prev, biologicalSex: "female" };
                    }

                    return {
                      ...prev,
                      biologicalSex: "male",
                      cyclePattern: undefined,
                      averageCycleLengthDays: "",
                      currentCycleDay: "",
                      knowCurrentCycleDay: false,
                      contraceptionStatus: undefined,
                      contraceptionDetail: "",
                      irregularCycleNotes: "",
                      postMenopauseNotes: "",
                      cycleSymptoms: [],
                    };
                  })
                )
              )}
            </View>
          </View>
        );

      case "body_metrics":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Body metrics (optional)</Text>
            <Text style={styles.questionSubtitle}>
              Add these now, or skip and update later from your profile.
            </Text>
            <Text style={styles.fieldLabel}>Height unit</Text>
            <View style={styles.unitRow}>
              <TouchableOpacity
                style={[
                  styles.unitButton,
                  draft.heightUnit === "metric" && styles.unitButtonActive,
                ]}
                onPress={() =>
                  setDraft((prev) => ({
                    ...prev,
                    heightUnit: "metric",
                    heightCm:
                      cmFromImperialHeight(prev.heightFeet, prev.heightInches)?.toString() ??
                      prev.heightCm,
                  }))
                }
                activeOpacity={0.86}
              >
                <Text
                  style={[
                    styles.unitButtonText,
                    draft.heightUnit === "metric" && styles.unitButtonTextActive,
                  ]}
                >
                  cm
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.unitButton,
                  draft.heightUnit === "imperial" && styles.unitButtonActive,
                ]}
                onPress={() =>
                  setDraft((prev) => {
                    const converted = imperialHeightFromCm(parseOptionalNumber(prev.heightCm));
                    return {
                      ...prev,
                      heightUnit: "imperial",
                      heightFeet: prev.heightFeet || converted.feet,
                      heightInches: prev.heightInches || converted.inches,
                    };
                  })
                }
                activeOpacity={0.86}
              >
                <Text
                  style={[
                    styles.unitButtonText,
                    draft.heightUnit === "imperial" && styles.unitButtonTextActive,
                  ]}
                >
                  ft/in
                </Text>
              </TouchableOpacity>
            </View>

            {draft.heightUnit === "metric" ? (
              <TextInput
                style={styles.input}
                placeholder="Height (cm)"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="decimal-pad"
                value={draft.heightCm}
                onChangeText={(value) => setDraft((prev) => ({ ...prev, heightCm: value }))}
              />
            ) : (
              <View style={styles.inlineInputs}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Feet"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="number-pad"
                  value={draft.heightFeet}
                  onChangeText={(value) => setDraft((prev) => ({ ...prev, heightFeet: value }))}
                />
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Inches"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={draft.heightInches}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, heightInches: value }))
                  }
                />
              </View>
            )}

            <Text style={styles.fieldLabel}>Weight unit</Text>
            <View style={styles.unitRow}>
              <TouchableOpacity
                style={[
                  styles.unitButton,
                  draft.weightUnit === "metric" && styles.unitButtonActive,
                ]}
                onPress={() =>
                  setDraft((prev) => ({
                    ...prev,
                    weightUnit: "metric",
                    weightKg:
                      kgFromStonesAndPounds(prev.weightStones, prev.weightPoundsUk)?.toString() ??
                      prev.weightKg,
                  }))
                }
                activeOpacity={0.86}
              >
                <Text
                  style={[
                    styles.unitButtonText,
                    draft.weightUnit === "metric" && styles.unitButtonTextActive,
                  ]}
                >
                  kg
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.unitButton,
                  draft.weightUnit === "imperial" && styles.unitButtonActive,
                ]}
                onPress={() =>
                  setDraft((prev) => {
                    const kg = parseOptionalNumber(prev.weightKg);
                    const totalLb = kg ? kg / 0.45359237 : 0;
                    const stLb = stonesAndPoundsFromTotalLb(totalLb);
                    return {
                      ...prev,
                      weightUnit: "imperial",
                      weightStones: stLb.st || prev.weightStones,
                      weightPoundsUk: stLb.lb || prev.weightPoundsUk,
                    };
                  })
                }
                activeOpacity={0.86}
              >
                <Text
                  style={[
                    styles.unitButtonText,
                    draft.weightUnit === "imperial" && styles.unitButtonTextActive,
                  ]}
                >
                  st / lb
                </Text>
              </TouchableOpacity>
            </View>

            {draft.weightUnit === "metric" ? (
              <TextInput
                style={styles.input}
                placeholder="Weight (kg)"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="decimal-pad"
                value={draft.weightKg}
                onChangeText={(value) => setDraft((prev) => ({ ...prev, weightKg: value }))}
              />
            ) : (
              <View style={styles.inlineInputs}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Stones"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={draft.weightStones}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, weightStones: value }))
                  }
                />
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Pounds (0–13)"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={draft.weightPoundsUk}
                  onChangeText={(value) =>
                    setDraft((prev) => ({ ...prev, weightPoundsUk: value }))
                  }
                />
              </View>
            )}
          </View>
        );

      case "cycle_pattern":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>What best describes your cycle pattern?</Text>
            <Text style={styles.questionSubtitle}>
              Optional context for female-specific readiness and recovery. You can choose “Prefer not
              to say”.
            </Text>
            <View style={styles.optionStack}>
              {cyclePatternOptions.map((option) =>
                renderOption(option.label, draft.cyclePattern === option.value, () =>
                  setDraft((prev) => ({
                    ...prev,
                    cyclePattern: option.value,
                    averageCycleLengthDays:
                      option.value === "regular" ? prev.averageCycleLengthDays : "",
                    knowCurrentCycleDay: option.value === "regular" ? prev.knowCurrentCycleDay : false,
                    currentCycleDay: option.value === "regular" ? prev.currentCycleDay : "",
                    irregularCycleNotes: option.value === "irregular" ? prev.irregularCycleNotes : "",
                    postMenopauseNotes:
                      option.value === "post_menopause" ? prev.postMenopauseNotes : "",
                    contraceptionStatus:
                      option.value === "no_cycle" ? prev.contraceptionStatus : undefined,
                    contraceptionDetail: option.value === "no_cycle" ? prev.contraceptionDetail : "",
                    cycleSymptoms:
                      option.value === "post_menopause" || option.value === "prefer_not_to_say"
                        ? []
                        : prev.cycleSymptoms,
                  }))
                )
              )}
            </View>
          </View>
        );

      case "cycle_length":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>How long is your cycle?</Text>
            <Text style={styles.questionSubtitle}>
              Enter your average cycle length in days.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Average cycle length (days)"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="number-pad"
              value={draft.averageCycleLengthDays}
              onChangeText={(value) =>
                setDraft((prev) => ({ ...prev, averageCycleLengthDays: value }))
              }
            />
          </View>
        );

      case "cycle_day_now": {
        const cycleLengthForPicker = parsePositiveInteger(draft.averageCycleLengthDays) ?? 35;
        const cycleDayOptions = Array.from(
          { length: cycleLengthForPicker },
          (_, index) => index + 1
        );

        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Where are you in your cycle right now?</Text>
            <Text style={styles.questionSubtitle}>
              If you know your current day, select it. Day options match your cycle length.
            </Text>
            <View style={styles.optionStack}>
              {renderOption("I know my current cycle day", draft.knowCurrentCycleDay, () =>
                setDraft((prev) => ({ ...prev, knowCurrentCycleDay: true }))
              )}
              {renderOption("I do not know", !draft.knowCurrentCycleDay, () =>
                setDraft((prev) => ({
                  ...prev,
                  knowCurrentCycleDay: false,
                  currentCycleDay: "",
                }))
              )}
            </View>
            {draft.knowCurrentCycleDay ? (
              <View style={styles.dayGrid}>
                {cycleDayOptions.map((day) => {
                  const selected = draft.currentCycleDay === String(day);
                  return (
                    <TouchableOpacity
                      key={day}
                      style={[styles.dayButton, selected && styles.dayButtonActive]}
                      onPress={() => setDraft((prev) => ({ ...prev, currentCycleDay: String(day) }))}
                      activeOpacity={0.86}
                    >
                      <Text style={[styles.dayButtonText, selected && styles.dayButtonTextActive]}>
                        {day}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      }

      case "irregular_cycle_info":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Tell us about your cycle pattern</Text>
            <Text style={styles.questionSubtitle}>
              Add any useful details, for example variable cycle length, missed periods, or symptoms.
            </Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              placeholder="Share a short note about your cycle pattern."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              value={draft.irregularCycleNotes}
              onChangeText={(value) =>
                setDraft((prev) => ({ ...prev, irregularCycleNotes: value }))
              }
            />
          </View>
        );

      case "contraception":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>If you have no cycle, what is the reason?</Text>
            <Text style={styles.questionSubtitle}>
              Contraception and related factors can change hormone interpretation.
            </Text>
            <View style={styles.optionStack}>
              {contraceptionOptions.map((option) =>
                renderOption(option.label, draft.contraceptionStatus === option.value, () =>
                  setDraft((prev) => ({ ...prev, contraceptionStatus: option.value }))
                )
              )}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Details (optional): contraception type, menopause, medical reason"
              placeholderTextColor={theme.colors.textMuted}
              value={draft.contraceptionDetail}
              onChangeText={(value) =>
                setDraft((prev) => ({ ...prev, contraceptionDetail: value }))
              }
            />
          </View>
        );

      case "post_menopause_info":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Post-menopause context</Text>
            <Text style={styles.questionSubtitle}>
              Optional. Share anything relevant such as years since menopause, HRT use, or key symptoms.
            </Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              placeholder="Add a short menopause note so we can personalise guidance."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              value={draft.postMenopauseNotes}
              onChangeText={(value) =>
                setDraft((prev) => ({ ...prev, postMenopauseNotes: value }))
              }
            />
          </View>
        );

      case "cycle_symptoms":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Any cycle-related symptoms?</Text>
            <Text style={styles.questionSubtitle}>Optional. Select all that apply.</Text>
            <View style={styles.optionStack}>
              {femaleSymptomOptions.map((symptom) =>
                renderOption(symptom, draft.cycleSymptoms.includes(symptom), () =>
                  setDraft((prev) => ({
                    ...prev,
                    cycleSymptoms: toggleArrayValue(prev.cycleSymptoms, symptom),
                  }))
                )
              )}
            </View>
          </View>
        );

      case "primary_sport": {
        const q = sportSearch.trim().toLowerCase();
        const filtered = sportOptions.filter(
          (opt) => !q || opt.label.toLowerCase().includes(q)
        );
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>What is your primary sport?</Text>
            <Text style={styles.questionSubtitle}>Optional. Search or pick what fits best.</Text>
            <TextInput
              style={styles.input}
              placeholder="Search sports…"
              placeholderTextColor={theme.colors.textMuted}
              value={sportSearch}
              onChangeText={setSportSearch}
            />
            <View style={styles.optionStack}>
              {filtered.map((option) =>
                renderOption(option.label, draft.primarySport === option.value, () =>
                  setDraft((prev) => ({ ...prev, primarySport: option.value }))
                )
              )}
            </View>
          </View>
        );
      }

      case "diet_style":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Which diet style is closest right now?</Text>
            <Text style={styles.questionSubtitle}>Optional. Select the closest match, or Other.</Text>
            <View style={styles.optionStack}>
              {dietOptions.map((option) =>
                renderOption(option.label, draft.dietStyle === option.value, () =>
                  setDraft((prev) => ({ ...prev, dietStyle: option.value }))
                )
              )}
            </View>
            {draft.dietStyle === "other" ? (
              <TextInput
                style={[styles.input, styles.multilineInput]}
                placeholder="Describe your diet (optional)"
                placeholderTextColor={theme.colors.textMuted}
                multiline
                value={draft.dietStyleOther}
                onChangeText={(value) =>
                  setDraft((prev) => ({ ...prev, dietStyleOther: value }))
                }
              />
            ) : null}
          </View>
        );

      case "goals":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>What are your main goals?</Text>
            <Text style={styles.questionSubtitle}>
              Optional. Select any that apply, or add detail under Other.
            </Text>
            <View style={styles.optionStack}>
              {goalOptions.map((goal) =>
                renderOption(goal, draft.goals.includes(goal), () =>
                  setDraft((prev) => ({
                    ...prev,
                    goals: toggleArrayValue(prev.goals, goal),
                  }))
                )
              )}
            </View>
            {draft.goals.includes("Other") ? (
              <TextInput
                style={[styles.input, styles.multilineInput]}
                placeholder="Other goals (optional)"
                placeholderTextColor={theme.colors.textMuted}
                multiline
                value={draft.goalNotesOther}
                onChangeText={(value) =>
                  setDraft((prev) => ({ ...prev, goalNotesOther: value }))
                }
              />
            ) : null}
          </View>
        );

      case "issues":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>What is holding you back right now?</Text>
            <Text style={styles.questionSubtitle}>
              Optional. Pick any that apply and add your own words below.
            </Text>
            <View style={styles.optionStack}>
              {issueOptions.map((issue) =>
                renderOption(issue, draft.mainIssues.includes(issue), () =>
                  setDraft((prev) => {
                    if (issue === "Nothing right now") {
                      return {
                        ...prev,
                        mainIssues: prev.mainIssues.includes(issue) ? [] : [issue],
                      };
                    }

                    const withoutNone = prev.mainIssues.filter(
                      (entry) => entry !== "Nothing right now"
                    );

                    return {
                      ...prev,
                      mainIssues: toggleArrayValue(withoutNone, issue),
                    };
                  })
                )
              )}
            </View>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              placeholder="Your own words (optional)"
              placeholderTextColor={theme.colors.textMuted}
              multiline
              value={draft.issuesFreeText}
              onChangeText={(value) =>
                setDraft((prev) => ({ ...prev, issuesFreeText: value }))
              }
            />
          </View>
        );

      case "notes":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Anything else we should know?</Text>
            <Text style={styles.questionSubtitle}>Optional notes for context.</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              placeholder="Injuries, scheduling constraints, travel, medications, etc."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              value={draft.notes}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, notes: value }))}
            />
          </View>
        );

      case "wearable_interest":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Do you want to connect wearables?</Text>
            <Text style={styles.questionSubtitle}>
              Choose your wearable preferences. Garmin integration is pending and cannot be connected yet.
            </Text>
            <View style={styles.optionStack}>
              {wearableIntentOptions.map((option) =>
                renderOption(option.label, draft.wearableIntent === option.value, () =>
                  setDraft((prev) => ({
                    ...prev,
                    wearableIntent: option.value,
                    wearableProviders:
                      option.value === "not_now" ? [] : prev.wearableProviders,
                    wearableConsentToShare:
                      option.value === "not_now" ? false : prev.wearableConsentToShare,
                  }))
                )
              )}
            </View>
          </View>
        );

      case "wearable_providers":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Which wearables do you use?</Text>
            <Text style={styles.questionSubtitle}>
              Select the providers you use. Selecting Garmin records future interest only; it does not connect Garmin.
            </Text>
            <View style={styles.optionStack}>
              {wearableProviderOptions.map((option) =>
                renderOption(option.label, draft.wearableProviders.includes(option.value), () =>
                  setDraft((prev) => ({
                    ...prev,
                    wearableProviders: toggleArrayValue(prev.wearableProviders, option.value),
                  }))
                )
              )}
            </View>
          </View>
        );

      case "wearable_sharing":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Wearable data and IMULAB</Text>
            <Text style={styles.questionSubtitle}>
              For available integrations, your phone or watch controls what leaves the platform.
              Garmin is not yet available; selecting it does not connect an account or share Garmin data.
            </Text>
            <Card style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Selected providers</Text>
                <Text style={styles.summaryValue}>
                  {draft.wearableProviders
                    .map(
                      (provider) =>
                        wearableProviderOptions.find((entry) => entry.value === provider)?.label ??
                        provider
                    )
                    .join(", ")}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Setup preference</Text>
                <Text style={styles.summaryValue}>
                  {draft.wearableProviders.length > 0 && draft.wearableProviders.every((provider) => provider === "garmin")
                    ? "Garmin — integration pending"
                    : draft.wearableIntent === "setup_now"
                      ? "Set up available providers now"
                      : "Set up available providers later"}
                </Text>
              </View>
            </Card>

            <Text style={styles.wearableDetailIntro}>
              If you connect an available provider, IMULAB may process the following categories where
              supported. These categories are not currently received from Garmin:
            </Text>
            <View style={styles.wearableBulletList}>
              <Text style={styles.wearableBullet}>• Activity and workouts (steps, sessions, duration)</Text>
              <Text style={styles.wearableBullet}>• Heart rate and recovery signals (e.g. resting HR)</Text>
              <Text style={styles.wearableBullet}>• Sleep and stress proxies where exposed by the provider</Text>
              <Text style={styles.wearableBullet}>• Device identifiers needed to maintain the connection</Text>
            </View>
            <Text style={styles.wearableDetailFoot}>
              For available integrations, you can revoke access in the provider app. Garmin remains
              pending and will require a separate connection and permission step when available.
            </Text>

            <TouchableOpacity
              style={[styles.confirmRow, draft.wearableConsentToShare && styles.confirmRowActive]}
              onPress={() =>
                setDraft((prev) => ({
                  ...prev,
                  wearableConsentToShare: !prev.wearableConsentToShare,
                }))
              }
              activeOpacity={0.86}
            >
              <View style={[styles.checkbox, draft.wearableConsentToShare && styles.checkboxActive]} />
              <Text style={styles.confirmText}>
                For available providers I connect, I allow IMULAB to process the categories described
                above, subject to my platform permissions and data-sharing settings. I understand
                that Garmin is pending and this choice does not connect or authorize Garmin.
              </Text>
            </TouchableOpacity>
          </View>
        );

      case "consent":
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Confirm and build your profile</Text>
            <Text style={styles.questionSubtitle}>
              Final check before we generate your dashboard experience.
            </Text>

            <Card style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Primary sport</Text>
                <Text style={styles.summaryValue}>
                  {draft.primarySport
                    ? sportOptions.find((entry) => entry.value === draft.primarySport)?.label ??
                      "Selected"
                    : "Skipped"}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Goals selected</Text>
                <Text style={styles.summaryValue}>{draft.goals.length}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Issues selected</Text>
                <Text style={styles.summaryValue}>{draft.mainIssues.length}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Wearables</Text>
                <Text style={styles.summaryValue}>
                  {draft.wearableIntent === "not_now"
                    ? "Not now"
                    : draft.wearableProviders.length > 0 && draft.wearableProviders.every((provider) => provider === "garmin")
                      ? "Garmin — integration pending"
                      : draft.wearableIntent === "setup_now"
                        ? "Set up available providers now"
                        : draft.wearableIntent === "setup_later"
                          ? "Set up available providers later"
                          : "Not set"}
                  {draft.wearableIntent !== "not_now" && draft.wearableProviders.includes("garmin") &&
                  draft.wearableProviders.some((provider) => provider !== "garmin")
                    ? "; Garmin integration pending"
                    : ""}
                </Text>
              </View>
            </Card>

            <TouchableOpacity
              style={[styles.confirmRow, draft.consentChecked && styles.confirmRowActive]}
              onPress={() => setDraft((prev) => ({ ...prev, consentChecked: !prev.consentChecked }))}
              activeOpacity={0.86}
            >
              <View style={[styles.checkbox, draft.consentChecked && styles.checkboxActive]} />
              <Text style={styles.confirmText}>
                I confirm these details are accurate and I consent to IMULAB using them to personalise
                blood, nutrition, and performance guidance.
              </Text>
            </TouchableOpacity>
          </View>
        );

      default:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.questionTitle}>Let&apos;s get you set up</Text>
            <Text style={styles.questionSubtitle}>
              We hit an unexpected state. Tap Continue to restart setup from the first question.
            </Text>
          </View>
        );
    }
  }

  if (loading) {
    return (
      <ScreenScaffold contentContainerStyle={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.heroTitle}>Let&apos;s get you set up</Text>
        <Text style={styles.heroSubtitle}>Loading your profile setup...</Text>
      </ScreenScaffold>
    );
  }

  if (buildingProfile) {
    return (
      <ScreenScaffold contentContainerStyle={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.heroTitle}>Building your profile</Text>
        <Text style={styles.heroSubtitle}>
          Creating your personalised dashboard. This will only take a moment.
        </Text>
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold contentContainerStyle={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardAwareWrap}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
      >
        <View style={styles.titleBlock}>
          <Text style={styles.screenTitle}>Let&apos;s get you set up</Text>
          {currentStep === "privacy" ? (
            <Text style={styles.screenSubtitle}>Please read the following carefully.</Text>
          ) : null}
        </View>

        <View style={styles.headerRow}>
          <View style={styles.progressMetaRow}>
            {isCurrentStepOptional ? <Text style={styles.optionalTag}>Optional</Text> : null}
          </View>
          <TouchableOpacity
            style={[styles.backTextButton, normalizedStepIndex === 0 && styles.backTextButtonDisabled]}
            onPress={handleBack}
            disabled={normalizedStepIndex === 0 || saving}
            activeOpacity={0.86}
          >
            <Text style={styles.backTextButtonLabel}>Back</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
          </View>
        </View>

        <View style={styles.questionWrap}>
          {currentStep === "privacy" ? (
            renderStepContent("privacy")
          ) : (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
              automaticallyAdjustKeyboardInsets
            >
              {currentStep ? renderStepContent(currentStep) : null}
            </ScrollView>
          )}
        </View>

        {currentStep !== "privacy" ? (
          <View
            style={[
              styles.footerActions,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            {stepError ? <Text style={styles.stepErrorText}>{stepError}</Text> : null}
            <TouchableOpacity
              style={[styles.primaryButton, saving && styles.primaryButtonDisabled]}
              onPress={() => void handleNext()}
              disabled={saving}
              activeOpacity={0.86}
            >
              <Text style={styles.primaryButtonText}>
                {saving
                  ? "Saving..."
                  : isFinalStep
                    ? "Build my profile"
                    : "Continue"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ height: Math.max(insets.bottom, 8) }} />
        )}
      </KeyboardAvoidingView>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  keyboardAwareWrap: {
    flex: 1,
    minHeight: 0,
  },
  titleBlock: {
    marginBottom: theme.spacing.sm,
    gap: 2,
  },
  screenTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    letterSpacing: 0.1,
    fontFamily: theme.fonts.body,
  },
  screenSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  progressMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
  },
  header: {
    marginBottom: theme.spacing.sm,
  },
  progressText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 0.2,
    fontFamily: theme.fonts.body,
  },
  optionalTag: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 2,
    paddingHorizontal: 8,
    overflow: "hidden",
  },
  backTextButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: theme.borderRadius.full,
  },
  backTextButtonDisabled: {
    opacity: 0.45,
  },
  backTextButtonLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  progressTrack: {
    height: 4,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.card,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
  },
  questionWrap: {
    flex: 1,
    minHeight: 0,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.lg + 2,
    paddingBottom: theme.spacing.xxl * 2,
  },
  stepContent: {
    gap: theme.spacing.lg,
  },
  questionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: "800",
    lineHeight: 38,
    fontFamily: theme.fonts.body,
  },
  questionSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  optionStack: {
    gap: theme.spacing.sm,
  },
  dayGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  dayButton: {
    minWidth: 44,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.sm,
  },
  dayButtonActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  dayButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  dayButtonTextActive: {
    color: theme.colors.text,
  },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md + 2,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.md,
  },
  optionButtonActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  optionText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    flex: 1,
    fontFamily: theme.fonts.body,
  },
  optionTextActive: {
    color: theme.colors.text,
  },
  optionIndicator: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: "transparent",
  },
  optionIndicatorActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  optionIndicatorCheck: {
    color: theme.colors.background,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 14,
    textAlign: "center",
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  unitRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  unitButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
    paddingVertical: theme.spacing.sm,
    alignItems: "center",
  },
  unitButtonActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  unitButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  unitButtonTextActive: {
    color: theme.colors.text,
  },
  inlineInputs: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  halfInput: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.backgroundAlt,
    borderRadius: theme.borderRadius.md,
    color: theme.colors.text,
    paddingVertical: theme.spacing.sm + 4,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.mono,
  },
  multilineInput: {
    minHeight: 120,
    textAlignVertical: "top",
  },
  summaryCard: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  summaryLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  summaryValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  confirmRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.sm,
  },
  confirmRowActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: "transparent",
    marginTop: 1,
  },
  checkboxActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  confirmText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  footerActions: {
    marginTop: theme.spacing.sm,
    flexDirection: "column",
    alignItems: "stretch",
    flexShrink: 0,
    gap: theme.spacing.xs,
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.sm + 4,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  privacyContinueButton: {
    flex: 0,
    flexGrow: 0,
    flexShrink: 0,
    alignSelf: "stretch",
    zIndex: 20,
    elevation: 20,
  },
  stepErrorText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
    paddingHorizontal: 2,
  },
  primaryButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  heroTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    textAlign: "center",
    fontFamily: theme.fonts.body,
  },
  heroSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 320,
    fontFamily: theme.fonts.body,
  },
  privacyEyebrow: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 1,
    fontFamily: theme.fonts.body,
  },
  privacyTitle: {
    color: theme.colors.text,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: "800",
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  privacySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  privacyList: {
    marginTop: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  privacyRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    alignItems: "flex-start",
  },
  privacyIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  privacyIconTick: {
    color: theme.colors.primary,
    fontSize: 13,
    fontFamily: theme.fonts.body,
  },
  privacyCopy: {
    flex: 1,
  },
  privacyItemTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  privacyItemBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  privacyStep: {
    flex: 1,
    minHeight: 0,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  privacyConsentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    flexShrink: 0,
    gap: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.sm,
  },
  privacyConsentRowActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  privacyConsentRowDisabled: {
    opacity: 0.55,
  },
  policyScrollFrame: {
    flex: 1,
    minHeight: 120,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.card,
    overflow: "hidden",
  },
  policyScroll: {
    flex: 1,
  },
  policyScrollContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  policyScrollText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  policyScrollHint: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  policyScrollReady: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    color: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
  policyReadButton: {
    marginTop: theme.spacing.sm,
    marginHorizontal: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
    alignSelf: "center",
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
  },
  policyReadButtonText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textDecorationLine: "underline",
    fontFamily: theme.fonts.body,
  },
  dobRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  dobSlash: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xl,
    fontFamily: theme.fonts.body,
  },
  dobField: {
    flex: 1,
    minWidth: 0,
    textAlign: "center",
  },
  wearableDetailIntro: {
    marginTop: theme.spacing.md,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  wearableBulletList: {
    marginTop: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  wearableBullet: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  wearableDetailFoot: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  privacyConsentCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.backgroundAlt,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  privacyConsentCheckboxActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  privacyConsentTick: {
    color: theme.colors.background,
    fontSize: 13,
    fontFamily: theme.fonts.body,
  },
  privacyConsentText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
});
