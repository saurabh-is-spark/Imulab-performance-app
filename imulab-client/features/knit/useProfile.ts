import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import type { ClientOnboardingProfile } from "../../lib/types";
import { getClientOnboardingProfile, saveClientOnboardingProfile } from "../../services/clientOnboarding";

/** The member's saved setup answers. `loading` is true until the first read finishes. */
export function useProfile() {
  const { user } = useAuth();
  const userId = user?.id;
  const [profile, setProfile] = useState<ClientOnboardingProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    if (!userId) return undefined;
    let active = true;
    getClientOnboardingProfile(userId)
      .then(saved => { if (active) setProfile(saved); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]));

  const save = useCallback(async (updates: Partial<ClientOnboardingProfile>) => {
    if (!userId) throw new Error("Please sign in again.");
    setProfile(await saveClientOnboardingProfile(userId, updates, { markComplete: true }));
  }, [userId]);

  return { profile, loading, save };
}
