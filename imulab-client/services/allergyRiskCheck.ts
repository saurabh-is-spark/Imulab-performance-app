import * as SecureStore from "expo-secure-store";
import {
  assessAllergyRisk,
  type AllergyRiskAnswers,
  type AllergyRiskAssessment,
} from "../lib/allergyRisk";

const ALLERGY_RISK_KEY_PREFIX = "imulab_allergy_risk_check_v1";

export interface AllergyRiskCheckRecord {
  id: string;
  clientId: string;
  createdAt: string;
  answers: AllergyRiskAnswers;
  assessment: AllergyRiskAssessment;
}

function toSafeKeySegment(value: unknown): string {
  const text = typeof value === "string" ? value : String(value ?? "");
  const sanitized = text.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^_+|_+$/g, "");
  return sanitized.length > 0 ? sanitized : "unknown";
}

function makeStorageKey(clientId: unknown): string {
  return `${ALLERGY_RISK_KEY_PREFIX}.${toSafeKeySegment(clientId)}`;
}

async function getItemSafe(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setItemSafe(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Ignore invalid-key or storage failures to avoid runtime crashes.
  }
}

function buildRecordId(clientId: string): string {
  return `allergy-risk-${clientId}-${Date.now()}`;
}

function toBoolean(value: unknown): boolean {
  return Boolean(value);
}

function sanitizeString(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
}

function sanitizeAnswers(input: AllergyRiskAnswers): AllergyRiskAnswers {
  return {
    suspectedFood: sanitizeString(input.suspectedFood),
    onset: input.onset,
    pattern: input.pattern,
    triggerAmount: input.triggerAmount,
    immediateSymptoms: sanitizeStringArray(input.immediateSymptoms) as AllergyRiskAnswers["immediateSymptoms"],
    delayedSymptoms: sanitizeStringArray(input.delayedSymptoms) as AllergyRiskAnswers["delayedSymptoms"],
    cofactors: sanitizeStringArray(input.cofactors) as AllergyRiskAnswers["cofactors"],
    hasAsthmaOrAtopy: toBoolean(input.hasAsthmaOrAtopy),
    improvedWithElimination: toBoolean(input.improvedWithElimination),
    recurredWithReintroduction: toBoolean(input.recurredWithReintroduction),
    previousEmergencyReaction: toBoolean(input.previousEmergencyReaction),
  };
}

function isRecordShape(value: unknown): value is AllergyRiskCheckRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<AllergyRiskCheckRecord>;
  return (
    typeof record.id === "string" &&
    typeof record.clientId === "string" &&
    typeof record.createdAt === "string" &&
    typeof record.answers === "object" &&
    typeof record.assessment === "object"
  );
}

async function getStoredRecords(clientId: string): Promise<AllergyRiskCheckRecord[]> {
  const raw = await getItemSafe(makeStorageKey(clientId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry) => isRecordShape(entry));
  } catch {
    return [];
  }
}

async function setStoredRecords(clientId: string, records: AllergyRiskCheckRecord[]): Promise<void> {
  await setItemSafe(makeStorageKey(clientId), JSON.stringify(records));
}

export async function getLatestAllergyRiskCheck(
  clientId: string
): Promise<AllergyRiskCheckRecord | null> {
  const records = await getStoredRecords(clientId);
  if (!records.length) return null;
  return records.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

export async function saveAllergyRiskCheck(
  clientId: string,
  answers: AllergyRiskAnswers
): Promise<AllergyRiskCheckRecord> {
  const safeAnswers = sanitizeAnswers(answers);
  const record: AllergyRiskCheckRecord = {
    id: buildRecordId(clientId),
    clientId,
    createdAt: new Date().toISOString(),
    answers: safeAnswers,
    assessment: assessAllergyRisk(safeAnswers),
  };

  const existing = await getStoredRecords(clientId);
  const next = [record, ...existing].slice(0, 25);
  await setStoredRecords(clientId, next);
  return record;
}
