import type { ClientOnboardingProfile, SessionUser } from "../lib/types";
import {
  getClientOnboardingProfile,
  saveClientOnboardingProfile,
} from "./clientOnboarding";
import { serverSessionMode } from "./serverSession";

/** Demo client: skips onboarding with a pre-filled female profile (28-day cycle, day 7). */
export const SKIP_CLIENT_EMAIL = "skip@imulab.com";
export const SKIP_CLIENT_PASSWORD = "skip123";

function skipProfilePayload(clientId: string): Partial<ClientOnboardingProfile> {
  const now = new Date().toISOString();
  return {
    age: 35,
    dateOfBirthIso: "1991-06-15",
    biologicalSex: "female",
    femaleHealth: {
      cyclePattern: "regular",
      averageCycleLengthDays: 28,
      currentCycleDay: 7,
      contraceptionStatus: "unsure",
      cycleSymptoms: [],
    },
    goals: ["Improve recovery"],
    mainIssues: [],
    completedAt: now,
  };
}

/**
 * After signing in as {@link SKIP_CLIENT_EMAIL}, seeds secure local onboarding data so the client
 * layout does not send the user through the intake flow.
 */
export async function seedSkipClientOnboardingIfNeeded(user: SessionUser): Promise<void> {
  // Demo shortcut only: never seeds a profile for a real server account.
  if (serverSessionMode === "server") return;
  if (user.role !== "client") return;
  if (user.email.trim().toLowerCase() !== SKIP_CLIENT_EMAIL.toLowerCase()) return;

  const existing = await getClientOnboardingProfile(user.id);
  if (existing?.completedAt) return;

  await saveClientOnboardingProfile(user.id, skipProfilePayload(user.id), {
    markComplete: true,
  });
}
