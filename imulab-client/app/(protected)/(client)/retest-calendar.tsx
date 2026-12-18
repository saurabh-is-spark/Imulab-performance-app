import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { useAuth } from "../../../auth/AuthContext";
import { WellnessDisclaimer } from "../../../components/WellnessDisclaimer";
import { buildClientRetestEntries, formatRetestDate } from "../../../lib/retestCalendar";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { CarePlan, Panel } from "../../../lib/types";
import { getCarePlansForClient, getPanelsByClientId } from "../../../services/api";

export default function ClientRetestCalendarScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [panels, setPanels] = useState<Panel[]>([]);
  const [carePlans, setCarePlans] = useState<CarePlan[]>([]);

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "client") {
        setLoading(false);
        return;
      }

      const [panelData, carePlanData] = await Promise.all([
        getPanelsByClientId(user.id),
        getCarePlansForClient(user.id),
      ]);

      setPanels(panelData);
      setCarePlans(carePlanData);
      setLoading(false);
    }

    void load();
  }, [user]);

  const entries = useMemo(() => buildClientRetestEntries(carePlans, panels), [carePlans, panels]);
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingEntries = useMemo(
    () => entries.filter((entry) => entry.scheduledFor >= todayIso),
    [entries, todayIso]
  );
  const nextEntry = upcomingEntries[0] ?? entries[0] ?? null;

  async function openRetestOrder(url?: string) {
    if (!url) {
      router.push("/order-blood-test" as never);
      return;
    }
    await WebBrowser.openBrowserAsync(url, {
      controlsColor: theme.colors.primary,
      showInRecents: true,
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
    });
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Retest Calendar</Text>
        <Text style={styles.subtitle}>
          Track confirmed retests and suggested follow-up windows based on your latest blood-test results.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={45}>
        <WellnessDisclaimer style={{ marginTop: theme.spacing.sm }} />
      </AnimatedEntrance>

      {loading ? (
        <AnimatedEntrance delay={70}>
          <Card>
            <Text style={styles.emptyTitle}>Loading retest dates...</Text>
          </Card>
        </AnimatedEntrance>
      ) : nextEntry ? (
        <>
          <AnimatedEntrance delay={80}>
            <Card style={styles.nextCard}>
              <Text style={styles.sectionEyebrow}>Next Up</Text>
              <Text style={styles.nextDate}>{formatRetestDate(nextEntry.scheduledFor)}</Text>
              <Text style={styles.nextName}>{nextEntry.name}</Text>
              <View
                style={[
                  styles.statusPill,
                  nextEntry.source === "partner_confirmed"
                    ? styles.statusConfirmed
                    : styles.statusSuggested,
                ]}
              >
                <Text style={styles.statusPillText}>
                  {nextEntry.source === "partner_confirmed" ? "Partner confirmed" : "Suggested window"}
                </Text>
              </View>
              <Text style={styles.reason}>{nextEntry.reason}</Text>
              <TouchableOpacity
                style={styles.orderBtn}
                onPress={() => openRetestOrder(nextEntry.purchaseUrl)}
                activeOpacity={0.85}
              >
                <Text style={styles.orderBtnText}>Order Retest</Text>
              </TouchableOpacity>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={120}>
            <Text style={styles.sectionTitle}>Upcoming Retests</Text>
            {entries.map((entry, index) => (
              <AnimatedEntrance key={entry.id} delay={130 + index * 40}>
                <Card style={styles.entryCard}>
                  <View style={styles.entryRow}>
                    <View style={styles.entryDateBadge}>
                      <Text style={styles.entryDateDay}>
                        {new Date(entry.scheduledFor).toLocaleDateString("en-GB", { day: "2-digit" })}
                      </Text>
                      <Text style={styles.entryDateMonth}>
                        {new Date(entry.scheduledFor).toLocaleDateString("en-GB", { month: "short" })}
                      </Text>
                    </View>
                    <View style={styles.entryCopy}>
                      <Text style={styles.entryName}>{entry.name}</Text>
                      <Text style={styles.entryMeta}>
                        {entry.source === "partner_confirmed" ? "Partner confirmed" : "AI suggested"} ·{" "}
                        {formatRetestDate(entry.scheduledFor)}
                      </Text>
                      <Text style={styles.entryReason}>{entry.reason}</Text>
                      <TouchableOpacity
                        style={styles.entryOrderBtn}
                        onPress={() => openRetestOrder(entry.purchaseUrl)}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.entryOrderBtnText}>Order this retest</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              </AnimatedEntrance>
            ))}
          </AnimatedEntrance>
        </>
      ) : (
        <AnimatedEntrance delay={80}>
          <Card>
            <Text style={styles.emptyTitle}>No retest dates yet</Text>
            <Text style={styles.emptyBody}>
              Order your first blood test or wait for a practitioner to recommend a retest schedule.
            </Text>
          </Card>
        </AnimatedEntrance>
      )}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    alignSelf: "flex-start",
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
  },
  backBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    fontFamily: theme.fonts.body,
  },
  nextCard: {
    marginBottom: theme.spacing.lg,
  },
  sectionEyebrow: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    fontFamily: theme.fonts.body,
  },
  nextDate: {
    color: theme.colors.text,
    fontSize: 34,
    fontWeight: "800",
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.mono,
  },
  nextName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "700",
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  statusPill: {
    alignSelf: "flex-start",
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  statusConfirmed: {
    borderColor: "rgba(34, 197, 94, 0.5)",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
  },
  statusSuggested: {
    borderColor: "rgba(201, 168, 76, 0.4)",
    backgroundColor: theme.colors.accentMuted,
  },
  statusPillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  reason: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  orderBtn: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: 10,
  },
  orderBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  entryCard: {
    marginBottom: theme.spacing.sm,
  },
  entryRow: {
    flexDirection: "row",
    gap: theme.spacing.md,
  },
  entryDateBadge: {
    width: 58,
    height: 66,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.backgroundAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  entryDateDay: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    lineHeight: 24,
    fontFamily: theme.fonts.mono,
  },
  entryDateMonth: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  entryCopy: {
    flex: 1,
  },
  entryName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  entryMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  entryReason: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  entryOrderBtn: {
    marginTop: theme.spacing.sm,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 7,
    paddingHorizontal: theme.spacing.sm,
  },
  entryOrderBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  emptyBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
});
