import * as SecureStore from "expo-secure-store";

export type NutritionMealMoment = "breakfast" | "lunch" | "dinner" | "snack";

export interface NutritionLogEntry {
  id: string;
  createdAt: string;
  name: string;
  moment: NutritionMealMoment;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  fibreGrams: number;
  notes?: string;
}

export interface NutritionDailyLog {
  clientId: string;
  date: string;
  entries: NutritionLogEntry[];
}

export interface NutritionMealInput {
  name: string;
  moment: NutritionMealMoment;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  fibreGrams: number;
  notes?: string;
}

export interface NutritionDailyTotals {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  fibreGrams: number;
}

const NUTRITION_LOG_KEY_PREFIX = "imulab_nutrition_log_v1";

function toSafeKeySegment(value: string): string {
  const sanitized = value.replace(/[^A-Za-z0-9._-]/g, "_");
  return sanitized.length > 0 ? sanitized : "unknown";
}

function keyFor(clientId: string, date: string): string {
  return `${NUTRITION_LOG_KEY_PREFIX}.${toSafeKeySegment(clientId)}.${toSafeKeySegment(date)}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function toSafeString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toSafeNumber(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Number(numeric.toFixed(1)));
}

function normalizeMoment(value: unknown): NutritionMealMoment {
  const normalized = toSafeString(value).trim().toLowerCase();
  if (
    normalized === "breakfast" ||
    normalized === "lunch" ||
    normalized === "dinner" ||
    normalized === "snack"
  ) {
    return normalized;
  }
  return "snack";
}

function sanitizeEntry(value: unknown): NutritionLogEntry | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = toSafeString(record.name).trim();
  if (!name) return null;

  return {
    id: toSafeString(record.id) || makeId("nutrition-entry"),
    createdAt: toSafeString(record.createdAt) || new Date().toISOString(),
    name,
    moment: normalizeMoment(record.moment),
    calories: toSafeNumber(record.calories),
    proteinGrams: toSafeNumber(record.proteinGrams),
    carbsGrams: toSafeNumber(record.carbsGrams),
    fatsGrams: toSafeNumber(record.fatsGrams),
    fibreGrams: toSafeNumber(record.fibreGrams),
    notes: toSafeString(record.notes).trim() || undefined,
  };
}

export function getIsoDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export async function getNutritionDailyLog(
  clientId: string,
  date = getIsoDate()
): Promise<NutritionDailyLog> {
  const storageKey = keyFor(clientId, date);
  const raw = await SecureStore.getItemAsync(storageKey);
  if (!raw) {
    return { clientId, date, entries: [] };
  }

  try {
    const parsed = JSON.parse(raw) as {
      clientId?: unknown;
      date?: unknown;
      entries?: unknown[];
    };
    const entries = Array.isArray(parsed.entries)
      ? parsed.entries
          .map((entry) => sanitizeEntry(entry))
          .filter((entry): entry is NutritionLogEntry => Boolean(entry))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];

    return {
      clientId: toSafeString(parsed.clientId) || clientId,
      date: toSafeString(parsed.date) || date,
      entries,
    };
  } catch {
    await SecureStore.deleteItemAsync(storageKey);
    return { clientId, date, entries: [] };
  }
}

export async function addNutritionLogEntry(
  clientId: string,
  input: NutritionMealInput,
  date = getIsoDate()
): Promise<NutritionDailyLog> {
  const current = await getNutritionDailyLog(clientId, date);
  const nextEntry: NutritionLogEntry = {
    id: makeId("nutrition-entry"),
    createdAt: new Date().toISOString(),
    name: input.name.trim(),
    moment: input.moment,
    calories: toSafeNumber(input.calories),
    proteinGrams: toSafeNumber(input.proteinGrams),
    carbsGrams: toSafeNumber(input.carbsGrams),
    fatsGrams: toSafeNumber(input.fatsGrams),
    fibreGrams: toSafeNumber(input.fibreGrams),
    notes: input.notes?.trim() || undefined,
  };
  const next: NutritionDailyLog = {
    ...current,
    entries: [nextEntry, ...current.entries].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
  };

  await SecureStore.setItemAsync(keyFor(clientId, date), JSON.stringify(next));
  return next;
}

export async function removeNutritionLogEntry(
  clientId: string,
  entryId: string,
  date = getIsoDate()
): Promise<NutritionDailyLog> {
  const current = await getNutritionDailyLog(clientId, date);
  const next: NutritionDailyLog = {
    ...current,
    entries: current.entries.filter((entry) => entry.id !== entryId),
  };
  await SecureStore.setItemAsync(keyFor(clientId, date), JSON.stringify(next));
  return next;
}

export function computeNutritionDailyTotals(
  entries: NutritionLogEntry[]
): NutritionDailyTotals {
  return entries.reduce<NutritionDailyTotals>(
    (acc, entry) => ({
      calories: acc.calories + entry.calories,
      proteinGrams: acc.proteinGrams + entry.proteinGrams,
      carbsGrams: acc.carbsGrams + entry.carbsGrams,
      fatsGrams: acc.fatsGrams + entry.fatsGrams,
      fibreGrams: acc.fibreGrams + entry.fibreGrams,
    }),
    {
      calories: 0,
      proteinGrams: 0,
      carbsGrams: 0,
      fatsGrams: 0,
      fibreGrams: 0,
    }
  );
}
