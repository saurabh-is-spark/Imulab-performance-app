import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import type { CarePlan, Panel } from "../../lib/types";
import { getCarePlansForClient, getPanelsByClientId } from "../../services/api";
import { KnitButton, KnitMessage, KnitRow } from "./KnitParts";
import { KnitShell } from "./KnitShell";
import { notAvailable } from "./routes";
import { knit, neutral } from "./tokens";

const fabric = neutral("Your plan");

type Row = { title: string; sub: string; href?: string };
type Next = { label: string; href: string };

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const today = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

export function planStatusText(plan: CarePlan): string {
  switch (plan.status) {
    case "accepted": return "Agreed";
    case "rejected": return "You declined this plan";
    case "client_countered": return "Waiting for your coach";
    default: return "Ready for you to review";
  }
}

/** Only what the app really knows. Parts of the day with no data yet say so, and no booking is offered until booking exists. */
export function buildPlan(panels: Panel[], plans: CarePlan[]): { rows: Row[]; next: Next | null } {
  const latest = panels.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const plan = plans[0];
  const rows: Row[] = [
    latest
      ? { title: "Results review", sub: `Your blood test from ${longDate(latest.date)}`, href: "/results" }
      : { title: "Your first blood test", sub: "Your results will appear here", href: "/results" },
    plan
      ? { title: "Your coach's plan", sub: planStatusText(plan), href: "/plans" }
      : { title: "Your coach's plan", sub: "Nothing from your coach yet", href: "/plans" },
    { title: "Today's training", sub: "Not available yet" },
    { title: "Today's meals", sub: "Not available yet" },
    { title: "Find your focus", sub: "Not available yet" },
  ];
  const next = !latest ? { label: "Order a blood test", href: "/order-blood-test" }
    : plan && !["accepted", "rejected", "client_countered"].includes(plan.status) ? { label: "Review your coach's plan", href: "/plans" }
    : { label: "View your results", href: "/results" };
  return { rows, next };
}

export function KnitPlan() {
  const { user } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const [data, setData] = useState<{ panels: Panel[]; plans: CarePlan[] } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!userId) return undefined;
    let active = true;
    setFailed(false);
    Promise.all([getPanelsByClientId(userId), getCarePlansForClient(userId)]).then(
      ([panels, plans]) => { if (active) setData({ panels, plans }); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [userId]);
  useFocusEffect(load);

  const plan = data && !failed ? buildPlan(data.panels, data.plans) : null;
  const next = plan?.next;

  return (
    <KnitShell
      fabric={fabric}
      title={"Your Performance\nPlan."}
      subtitle={today()}
      footer={next ? <KnitButton label={next.label} onPress={() => router.push(next.href as never)} /> : undefined}
    >
      {failed ? (
        <KnitMessage title="We could not load your plan" detail="Check your connection and try again." action={{ label: "Try again", onPress: load }} />
      ) : !plan ? (
        <ActivityIndicator color={knit.white} accessibilityLabel="Loading your plan" />
      ) : plan.rows.map((row, index) => (
        <KnitRow
          key={row.title}
          title={row.title}
          sub={row.sub}
          last={index === plan.rows.length - 1}
          onPress={() => router.push((row.href ?? notAvailable(row.title, "plan")) as never)}
        />
      ))}
    </KnitShell>
  );
}
