import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { ClientRequestError } from "../../lib/authenticatedClient";
import type { Panel } from "../../lib/types";
import { getPanelsByClientId } from "../../services/api";

export type PanelsFailure = "unavailable" | "denied" | "signin";

/** The member's blood panels, refreshed each time the screen is shown. `panels` stays null until the first answer. */
export function usePanels() {
  const { user } = useAuth();
  const userId = user?.id;
  const [panels, setPanels] = useState<Panel[] | null>(null);
  const [failed, setFailed] = useState<PanelsFailure | null>(null);

  const load = useCallback(() => {
    if (!userId) return undefined;
    let active = true;
    setFailed(null);
    getPanelsByClientId(userId).then(
      data => { if (active) setPanels(data); },
      (error: unknown) => {
        if (!active) return;
        const code = error instanceof ClientRequestError ? error.code : null;
        setFailed(code === "ACCESS_DENIED" ? "denied" : code === "AUTH_REQUIRED" || code === "SESSION_EXPIRED" ? "signin" : "unavailable");
      },
    );
    return () => { active = false; };
  }, [userId]);
  useFocusEffect(load);

  const latest = useMemo(() => panels?.slice().sort((a, b) => b.date.localeCompare(a.date))[0] ?? null, [panels]);
  return { panels, latest, failed, reload: load };
}
