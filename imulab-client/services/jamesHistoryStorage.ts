import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

export type JamesHistoryEntry = {
  id: string;
  at: string;
  question: string;
  answer: string;
};

const MAX_ENTRIES = 40;

function webKey(userId: string) {
  return `imulab.jamesHistory.${userId}`;
}

const nativeDir = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}james-history`
  : null;

function nativePath(userId: string) {
  return nativeDir ? `${nativeDir}/${userId}.json` : null;
}

export async function loadJamesHistory(userId: string): Promise<JamesHistoryEntry[]> {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage === "undefined") return [];
      const raw = localStorage.getItem(webKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as JamesHistoryEntry[]) : [];
    }

    const path = nativePath(userId);
    if (!path || !nativeDir) return [];
    await FileSystem.makeDirectoryAsync(nativeDir, { intermediates: true }).catch(() => {});
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(path);
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as JamesHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export async function appendJamesHistory(
  userId: string,
  entry: Pick<JamesHistoryEntry, "question" | "answer">
): Promise<void> {
  const prev = await loadJamesHistory(userId);
  const next: JamesHistoryEntry[] = [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      at: new Date().toISOString(),
      question: entry.question.trim(),
      answer: entry.answer.trim(),
    },
    ...prev,
  ].slice(0, MAX_ENTRIES);

  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(webKey(userId), JSON.stringify(next));
    }
    return;
  }

  const path = nativePath(userId);
  if (!path || !nativeDir) return;
  await FileSystem.makeDirectoryAsync(nativeDir, { intermediates: true }).catch(() => {});
  await FileSystem.writeAsStringAsync(path, JSON.stringify(next));
}
