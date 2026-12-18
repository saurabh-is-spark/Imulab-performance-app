import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { HealthScoreBadge } from "../../../components/HealthScoreBadge";
import { PressableScale } from "../../../components/PressableScale";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { WellnessDisclaimer } from "../../../components/WellnessDisclaimer";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { DeviceHealthInsight } from "../../../lib/deviceHealth";
import type { Panel } from "../../../lib/types";
import { computeHealthScore, getPanelsByClientId } from "../../../services/api";
import { getDeviceHealthInsight, getDeviceHealthProviderLabel } from "../../../services/deviceHealth";

export default function ResultsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [panels, setPanels] = useState<Panel[]>([]);
  const [deviceHealth, setDeviceHealth] = useState<DeviceHealthInsight | null>(null);
  const [loading, setLoading] = useState(true);

  const latestPanel = useMemo(() => {
    return panels.slice().sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  }, [panels]);

  const integratedInsight = useMemo(() => {
    const summary = deviceHealth?.summary;
    if (!summary || !latestPanel) return null;
    const outOfRange = latestPanel.markers.filter((marker) => marker.status !== "optimal");
    const focus = outOfRange.slice(0, 2).map((marker) => marker.name).join(", ");

    if (outOfRange.length >= 2 && typeof summary.avgSleepHours === "number" && summary.avgSleepHours < 7) {
      return `Sleep has averaged ${summary.avgSleepHours}h while ${outOfRange.length} blood markers need review (${focus}). This helps separate recovery debt from blood-marker changes before your plan is updated.`;
    }

    if (
      typeof summary.avgRestingHeartRate === "number" &&
      typeof summary.totalWorkoutMinutes === "number" &&
      summary.avgRestingHeartRate > 58 &&
      summary.totalWorkoutMinutes > 180
    ) {
      return `Resting heart rate is averaging ${summary.avgRestingHeartRate} bpm across ${summary.totalWorkoutMinutes} minutes of recorded activity in the last 7 days. Reviewing this beside blood trends helps show whether fatigue is more likely activity-related or biomarker-led.`;
    }

    if (typeof summary.avgHrv === "number") {
      return `HRV is averaging ${summary.avgHrv} ms over the last week. Used with your blood results, this gives IMULAB a stronger recovery context before recommending next steps.`;
    }

    return `Blood markers and device-health trends can now be reviewed together. This gives your practitioner cleaner performance context before they build your next recommendation.`;
  }, [deviceHealth?.summary, latestPanel]);

  useEffect(() => {
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }
      const [data, wearable] = await Promise.all([
        getPanelsByClientId(user.id),
        getDeviceHealthInsight(user.id),
      ]);
      setPanels(data);
      setDeviceHealth(wearable);
      setLoading(false);
    }
    void load();
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (!user) return undefined;
      void (async () => {
        const [data, wearable] = await Promise.all([
          getPanelsByClientId(user.id),
          getDeviceHealthInsight(user.id),
        ]);
        setPanels(data);
        setDeviceHealth(wearable);
      })();
      return undefined;
    }, [user])
  );

  if (loading) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{
          paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2,
        }}
      >
        <View style={styles.loadingHeader}>
          <SkeletonBlock width={180} height={24} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="76%" height={13} />
        </View>

        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={`result-skeleton-${index}`} style={styles.card}>
            <SkeletonBlock width="55%" height={16} style={{ marginBottom: 10 }} />
            <SkeletonBlock width={96} height={12} />
          </Card>
        ))}
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{
        paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2,
      }}
    >
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Blood Test Results</Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={35}>
        <WellnessDisclaimer style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }} />
      </AnimatedEntrance>

      {deviceHealth?.status === "connected" ? (
        <AnimatedEntrance delay={90}>
          <Card style={styles.deviceHealthCard}>
            <Text style={styles.deviceHealthTitle}>
              {getDeviceHealthProviderLabel(deviceHealth.provider)} Context (7-day)
            </Text>
            <Text style={styles.deviceHealthLead}>
              Cross-linking blood results with device health shows whether performance changes are
              more likely coming from recovery behaviour, activity levels, or biomarker imbalance.
            </Text>
            <View style={styles.deviceHealthRow}>
              <View style={styles.deviceHealthItem}>
                <Text style={styles.deviceHealthLabel}>Sleep</Text>
                <Text style={styles.deviceHealthValue}>
                  {typeof deviceHealth.summary.avgSleepHours === "number"
                    ? `${deviceHealth.summary.avgSleepHours}h`
                    : "No data"}
                </Text>
              </View>
              <View style={styles.deviceHealthItem}>
                <Text style={styles.deviceHealthLabel}>Resting HR</Text>
                <Text style={styles.deviceHealthValue}>
                  {typeof deviceHealth.summary.avgRestingHeartRate === "number"
                    ? `${deviceHealth.summary.avgRestingHeartRate} bpm`
                    : "No data"}
                </Text>
              </View>
              <View style={styles.deviceHealthItem}>
                <Text style={styles.deviceHealthLabel}>HRV</Text>
                <Text style={styles.deviceHealthValue}>
                  {typeof deviceHealth.summary.avgHrv === "number"
                    ? `${deviceHealth.summary.avgHrv} ms`
                    : "No data"}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.deviceHealthAction}
              onPress={() => router.push("/device-health" as never)}
              activeOpacity={0.85}
            >
              <Text style={styles.deviceHealthActionText}>Manage Device Health</Text>
            </TouchableOpacity>
            <View style={styles.benefitWrap}>
              <Text style={styles.benefitTitle}>Why this link is useful</Text>
              <Text style={styles.benefitLine}>• Adds recovery and activity context to blood-test trends.</Text>
              <Text style={styles.benefitLine}>• Helps personalise retest timing and coaching focus.</Text>
              <Text style={styles.benefitLine}>• Improves confidence in what to adjust first.</Text>
            </View>
            {integratedInsight ? (
              <View style={styles.insightBox}>
                <Text style={styles.insightTitle}>Integrated View</Text>
                <Text style={styles.insightBody}>{integratedInsight}</Text>
              </View>
            ) : null}
          </Card>
        </AnimatedEntrance>
      ) : (
        <AnimatedEntrance delay={90}>
          <Card style={styles.deviceHealthCard}>
            <Text style={styles.deviceHealthTitle}>Device Health</Text>
            <Text style={styles.deviceHealthLead}>
              Connect Apple Health or Health Connect to place sleep, heart metrics, and activity
              beside your blood results.
            </Text>
            <TouchableOpacity
              style={styles.deviceHealthAction}
              onPress={() => router.push("/device-health" as never)}
              activeOpacity={0.85}
            >
              <Text style={styles.deviceHealthActionText}>Open Device Health Setup</Text>
            </TouchableOpacity>
          </Card>
        </AnimatedEntrance>
      )}

      {panels.length === 0 ? (
        <AnimatedEntrance delay={120}>
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No results yet</Text>
            <Text style={styles.emptySubtitle}>
              Order a blood test from Home and your biomarker timeline will appear here.
            </Text>
          </Card>
        </AnimatedEntrance>
      ) : (
        panels
          .slice()
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((panel, index) => {
            const score = computeHealthScore(panel.markers);
            const nonOptimal = panel.markers.filter((marker) => marker.status !== "optimal");
            const primaryStatus =
              nonOptimal[0]?.status === "high" || nonOptimal[0]?.status === "low"
                ? nonOptimal[0]?.status
                : nonOptimal[0]?.status === "borderline"
                  ? "borderline"
                  : "optimal";

            const accentColor =
              primaryStatus === "high" || primaryStatus === "low"
                ? theme.colors.danger
                : primaryStatus === "borderline"
                  ? theme.colors.warning
                  : theme.colors.success;

            const scoreColor =
              score >= 85 ? theme.colors.success : score >= 70 ? theme.colors.warning : theme.colors.danger;

            const issueChips = nonOptimal.slice(0, 2);

            return (
              <AnimatedEntrance key={panel.id} delay={120 + index * 70}>
                <PressableScale
                  onPress={() =>
                    router.push({
                      pathname: "/panel/[id]",
                      params: { id: panel.id },
                    } as never)
                  }
                >
                  <Card style={[styles.card, styles.resultCard]}>
                    <View style={[styles.accentStrip, { backgroundColor: accentColor }]} />
                    <View style={styles.resultContent}>
                      <View style={styles.resultLeft}>
                        <Text style={styles.panelName}>{panel.name}</Text>
                        <Text style={styles.panelDate}>{panel.date}</Text>
                        {issueChips.length > 0 ? (
                          <View style={styles.chipRow}>
                            {issueChips.map((marker) => (
                              <View key={marker.id} style={styles.issueChip}>
                                <Text style={styles.issueChipText}>
                                  {marker.name} {marker.status === "borderline" ? "borderline" : marker.status}
                                </Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.resultRight}>
                        <Text style={[styles.scoreValue, { color: scoreColor }]}>{score}</Text>
                      </View>
                    </View>
                  </Card>
                </PressableScale>
              </AnimatedEntrance>
            );
          })
      )}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  loadingHeader: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  backBtn: {
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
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
    marginTop: theme.spacing.sm,
  },
  allergyCard: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  allergyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.xs,
  },
  allergySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  allergyAction: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: theme.spacing.sm + 1,
  },
  allergyActionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  deviceHealthCard: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.card,
  },
  deviceHealthTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.sm,
  },
  deviceHealthRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  deviceHealthLead: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  deviceHealthItem: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  deviceHealthLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  deviceHealthValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
    marginTop: 4,
  },
  deviceHealthAction: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: theme.spacing.sm + 1,
  },
  deviceHealthActionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  benefitWrap: {
    marginTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    paddingTop: theme.spacing.sm,
  },
  benefitTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    marginBottom: 6,
  },
  benefitLine: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
    marginBottom: 4,
  },
  insightBox: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  insightTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  insightBody: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  emptyCard: {
    marginTop: theme.spacing.sm,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.md,
    fontFamily: theme.fonts.body,
  },
  emptySubtitle: {
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  resultCard: {
    position: "relative",
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  accentStrip: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },
  resultContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  resultLeft: {
    flex: 1,
  },
  resultRight: {
    justifyContent: "center",
    alignItems: "flex-end",
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  panelName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  panelDate: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  issueChip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(201,168,76,0.4)",
    backgroundColor: theme.colors.accentMuted,
    paddingVertical: 3,
    paddingHorizontal: theme.spacing.sm,
  },
  issueChipText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  scoreValue: {
    fontSize: 30,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
});
