import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useAuth } from "../../../auth/AuthContext";
import { Card } from "../../../components/Card";
import { HealthScoreBadge } from "../../../components/HealthScoreBadge";
import { MarkersImprovementModal } from "../../../components/MarkersImprovementModal";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { CarePlan, Panel } from "../../../lib/types";
import { buildClientRetestEntries, formatRetestDate } from "../../../lib/retestCalendar";
import { computeHealthScore, getCarePlansForClient, getPanelsByClientId } from "../../../services/api";
import { getDeviceHealthInsight, getDeviceHealthProviderLabel } from "../../../services/deviceHealth";

/** Ambient art for wearable CTA: fit couple, gym, facing camera—reads monochrome under scrim. */
const WEARABLE_HERO_IMAGE =
  "https://images.unsplash.com/photo-1683509602596-f04aca698097?auto=format&fit=crop&w=1400&q=82";

type MainAction = {
  title: string;
  subtitle: string;
  ctaLabel: string;
  onPress: () => void;
};

function formatFriendlyDate(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatToday(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function ClientDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [panels, setPanels] = useState<Panel[]>([]);
  const [carePlans, setCarePlans] = useState<CarePlan[]>([]);
  const [wearableInsight, setWearableInsight] = useState<Awaited<
    ReturnType<typeof getDeviceHealthInsight>
  > | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [improvementOpen, setImprovementOpen] = useState(false);

  const firstName = useMemo(() => user?.name?.split(" ")[0] ?? "there", [user?.name]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;

    setLoadError(null);
    try {
      const [panelData, wearableData, planData] = await Promise.all([
        getPanelsByClientId(user.id),
        getDeviceHealthInsight(user.id),
        getCarePlansForClient(user.id),
      ]);

      setPanels(panelData);
      setWearableInsight(wearableData);
      setCarePlans(planData);
    } catch {
      setLoadError("We couldn’t refresh your dashboard. Check your connection and try again.");
    }
  }, [user]);

  useEffect(() => {
    let active = true;

    async function load() {
      await loadDashboard();
      if (!active) return;
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard])
  );

  const latestPanel = useMemo(
    () => panels.slice().sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
    [panels]
  );
  const latestScore = latestPanel ? computeHealthScore(latestPanel.markers) : 0;
  const flaggedMarkers = useMemo(() => {
    if (!latestPanel) return [];
    return latestPanel.markers.filter((marker) => marker.status !== "optimal");
  }, [latestPanel]);

  const latestActionablePlan = useMemo(() => {
    return (
      carePlans
        .filter((plan) => plan.status === "sent" || plan.status === "partner_updated")
        .slice()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
    );
  }, [carePlans]);

  const retestEntries = useMemo(() => buildClientRetestEntries(carePlans, panels), [carePlans, panels]);
  const nextRetestEntry = retestEntries[0] ?? null;

  const wearableLabel = getDeviceHealthProviderLabel(wearableInsight?.provider ?? null);
  const wearableConnected = wearableInsight?.status === "connected";
  const wearableSummary = wearableInsight?.summary;

  const mainAction = useMemo<MainAction>(() => {
    if (!latestPanel) {
      return {
        title: "Start your baseline",
        subtitle: "Order your first blood test to unlock trends and practitioner-ready context.",
        ctaLabel: "Order blood test",
        onPress: () => router.push("/order-blood-test" as never),
      };
    }

    if (latestActionablePlan) {
      return {
        title: "Your supplement plan is ready",
        subtitle: "Review, accept, and choose one-time or recurring payment.",
        ctaLabel: "Open plan",
        onPress: () => router.push("/plans" as never),
      };
    }

    if (!user?.linkedPartnerId) {
      return {
        title: "Link your practitioner",
        subtitle: "Share results securely so they can send plans and notes tailored to you.",
        ctaLabel: "Link practitioner",
        onPress: () => router.push("/link-partner" as never),
      };
    }

    if (nextRetestEntry) {
      return {
        title: "Next blood test window",
        subtitle: `Recommended for ${formatRetestDate(nextRetestEntry.scheduledFor)}.`,
        ctaLabel: "Open retest calendar",
        onPress: () => router.push("/retest-calendar" as never),
      };
    }

    return {
      title: "Review your latest results",
      subtitle: "Open your full marker list and trends from your most recent panel.",
      ctaLabel: "Open blood test results",
      onPress: () => router.push("/results" as never),
    };
  }, [latestActionablePlan, latestPanel, nextRetestEntry, router, user?.linkedPartnerId]);

  useEffect(() => {
    if (!user || loading || !latestActionablePlan) return;

    let cancelled = false;
    const storageKey = `imulab_plan_alert_seen_${user.id}`;
    const marker = `${latestActionablePlan.id}:${latestActionablePlan.updatedAt}`;

    async function notifyPlanReady() {
      const seenMarker = await SecureStore.getItemAsync(storageKey);
      if (seenMarker === marker || cancelled) return;

      await SecureStore.setItemAsync(storageKey, marker);
      if (cancelled) return;

      Alert.alert(
        "New supplement plan ready",
        "Your practitioner has sent a supplement plan. Review, accept, and choose one-time or recurring payment.",
        [
          { text: "Later", style: "cancel" },
          {
            text: "Review now",
            onPress: () => router.push("/plans" as never),
          },
        ]
      );
    }

    void notifyPlanReady();

    return () => {
      cancelled = true;
    };
  }, [latestActionablePlan, loading, router, user]);

  if (!user) {
    return (
      <ScreenScaffold>
        <View style={styles.centered}>
          <Text style={styles.centerTitle}>Please sign in</Text>
          <Text style={styles.centerSubtitle}>Log in to open your dashboard.</Text>
        </View>
      </ScreenScaffold>
    );
  }

  if (loading) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
      >
        <View style={styles.loadingHeader}>
          <SkeletonBlock width={130} height={12} style={{ marginBottom: 10 }} />
          <SkeletonBlock width={250} height={30} />
        </View>
        <Card variant="elevated" style={styles.loadingHero}>
          <SkeletonBlock width="50%" height={14} />
          <View style={styles.loadingScoreWrap}>
            <SkeletonBlock width={88} height={88} radius={44} />
            <View style={{ flex: 1, gap: 8 }}>
              <SkeletonBlock width="100%" height={16} />
              <SkeletonBlock width="94%" height={14} />
            </View>
          </View>
          <SkeletonBlock width="100%" height={44} radius={20} />
        </Card>
        <Card style={styles.loadingCard}>
          <SkeletonBlock width="40%" height={14} />
          <SkeletonBlock width="100%" height={14} style={{ marginTop: 8 }} />
          <SkeletonBlock width="100%" height={14} style={{ marginTop: 8 }} />
        </Card>
      </ScreenScaffold>
    );
  }

  const showStaleDashboard = loadError && panels.length > 0;

  if (loadError && panels.length === 0 && carePlans.length === 0) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
      >
        <View style={styles.compactHeader}>
          <Text style={styles.dateLine}>{formatToday()}</Text>
          <View style={styles.titleRow}>
            <Text style={styles.pageTitle}>
              {getTimeGreeting()}, {firstName}
            </Text>
            <TouchableOpacity onPress={() => router.push("/profile" as never)} activeOpacity={0.86}>
              <Text style={styles.profileLink}>Profile</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Card style={styles.errorStateCard}>
          <Text style={styles.errorStateTitle}>Dashboard didn’t load</Text>
          <Text style={styles.errorStateBody}>{loadError}</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => {
              setLoading(true);
              void (async () => {
                await loadDashboard();
                setLoading(false);
              })();
            }}
            activeOpacity={0.86}
          >
            <Text style={styles.primaryButtonText}>Try again</Text>
          </TouchableOpacity>
        </Card>
      </ScreenScaffold>
    );
  }

  function openResults() {
    router.push("/results" as never);
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <MarkersImprovementModal
        visible={improvementOpen}
        onClose={() => setImprovementOpen(false)}
        markers={flaggedMarkers}
      />

      <View style={styles.compactHeader}>
        <Text style={styles.dateLine}>{formatToday()}</Text>
        <View style={styles.titleRow}>
          <Text style={styles.pageTitle}>
            {getTimeGreeting()}, {firstName}
          </Text>
          <TouchableOpacity onPress={() => router.push("/profile" as never)} activeOpacity={0.86}>
            <Text style={styles.profileLink}>Profile</Text>
          </TouchableOpacity>
        </View>
      </View>

      {showStaleDashboard ? (
        <Card style={styles.loadErrorBanner}>
          <Text style={styles.loadErrorBannerText}>{loadError}</Text>
          <TouchableOpacity
            onPress={() => void loadDashboard()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.loadErrorBannerAction}>Retry</Text>
          </TouchableOpacity>
        </Card>
      ) : null}

      <TouchableOpacity
        style={styles.scoreCard}
        onPress={latestPanel ? openResults : mainAction.onPress}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={
          latestPanel ? "Current blood test score, open all results" : mainAction.title
        }
      >
        <View style={styles.scoreCardAccent} />
        <View style={styles.scoreCardInner}>
          <Text style={styles.scoreCardKicker}>Current blood test score</Text>
          <View style={styles.scoreRow}>
            {latestPanel ? (
              <>
                <HealthScoreBadge score={latestScore} size="md" hideLabel />
                <View style={styles.scoreMeta}>
                  <Text style={styles.scoreNumber}>{latestScore}</Text>
                  <Text style={styles.scoreHintFromLatest}>
                    From {latestPanel.name} · {formatFriendlyDate(latestPanel.date)}
                  </Text>
                  <Text style={styles.tapResultsCue}>Tap to open all results</Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={theme.colors.textMuted} />
              </>
            ) : (
              <>
                <View style={styles.scorePlaceholderSm}>
                  <Text style={styles.scorePlaceholderText}>--</Text>
                </View>
                <View style={styles.scoreMeta}>
                  <Text style={styles.noScoreTitle}>No panel yet</Text>
                  <Text style={styles.scoreHintFromLatest}>{mainAction.title}</Text>
                  <Text style={styles.tapResultsCue}>{mainAction.ctaLabel}</Text>
                </View>
              </>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {nextRetestEntry ? (
        <Text style={styles.retestHint}>
          Next retest suggestion: {formatRetestDate(nextRetestEntry.scheduledFor)}
        </Text>
      ) : null}

      {latestPanel ? (
        <TouchableOpacity
          style={styles.secondaryOutlineBtn}
          onPress={mainAction.onPress}
          activeOpacity={0.86}
        >
          <Text style={styles.secondaryOutlineBtnText}>{mainAction.ctaLabel}</Text>
        </TouchableOpacity>
      ) : null}

      {flaggedMarkers.length > 0 ? (
        <TouchableOpacity
          style={styles.improveBtn}
          onPress={() => setImprovementOpen(true)}
          activeOpacity={0.86}
        >
          <Ionicons name="analytics-outline" size={18} color={theme.colors.primary} />
          <Text style={styles.improveBtnText}>See what needs improvement</Text>
        </TouchableOpacity>
      ) : null}

      {wearableConnected ? (
        <Card style={styles.wearableConnectedCard}>
          <View style={styles.wearableConnectedHeader}>
            <Text style={styles.wearableConnectedKicker}>{wearableLabel}</Text>
            <TouchableOpacity onPress={() => router.push("/device-health" as never)} hitSlop={12}>
              <Text style={styles.wearableManage}>Manage</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.wearableConnectedTitle}>Recovery context</Text>
          <Text style={styles.wearableConnectedBody}>
            Wearable trends beside your latest blood work. Open Device Health for detail.
          </Text>
          <View style={styles.statGrid}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Sleep avg</Text>
              <Text style={styles.statValue}>
                {typeof wearableSummary?.avgSleepHours === "number"
                  ? `${wearableSummary.avgSleepHours.toFixed(1)} h`
                  : "—"}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>HRV</Text>
              <Text style={styles.statValue}>
                {typeof wearableSummary?.avgHrv === "number"
                  ? `${wearableSummary.avgHrv.toFixed(0)} ms`
                  : "—"}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Resting HR</Text>
              <Text style={styles.statValue}>
                {typeof wearableSummary?.avgRestingHeartRate === "number"
                  ? `${wearableSummary.avgRestingHeartRate.toFixed(0)}`
                  : "—"}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Training min</Text>
              <Text style={styles.statValue}>
                {typeof wearableSummary?.totalWorkoutMinutes === "number"
                  ? `${Math.round(wearableSummary.totalWorkoutMinutes)}`
                  : "—"}
              </Text>
            </View>
          </View>
        </Card>
      ) : (
        <TouchableOpacity
          style={styles.wearablePromoWrap}
          onPress={() =>
            router.push({ pathname: "/device-health", params: { guided: "1" } } as never)
          }
          activeOpacity={0.9}
        >
          <Image
            source={{ uri: WEARABLE_HERO_IMAGE }}
            style={styles.wearablePromoImage}
            contentFit="cover"
          />
          <View style={styles.wearablePromoScrim} />
          <View style={styles.wearablePromoInner}>
            <Text style={styles.wearablePromoKicker}>Wearables</Text>
            <Text style={styles.wearablePromoTitle}>Connect your wearable</Text>
            <Text style={styles.wearablePromoBody}>
              Sleep, HRV, and recovery signals next to your blood markers. We walk you through setup
              step by step.
            </Text>
            <View style={styles.wearablePromoCta}>
              <Text style={styles.wearablePromoCtaText}>Start setup</Text>
              <Ionicons name="arrow-forward" size={18} color={theme.colors.background} />
            </View>
          </View>
        </TouchableOpacity>
      )}

      <View style={styles.disclaimerCard}>
        <View style={styles.disclaimerDot} />
        <Text style={styles.disclaimerText}>
          Wellness and education only, not a diagnosis. Speak with your clinician about care
          decisions.
        </Text>
      </View>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  centerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  centerSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  loadingHeader: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  loadingHero: {
    marginBottom: theme.spacing.md,
    gap: theme.spacing.md,
  },
  loadingScoreWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  loadingCard: {
    marginBottom: theme.spacing.md,
  },
  errorStateCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  errorStateTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  errorStateBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    fontFamily: theme.fonts.body,
  },
  loadErrorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderColor: theme.colors.warning,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(245, 158, 11, 0.1)",
  },
  loadErrorBannerText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  loadErrorBannerAction: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  compactHeader: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  dateLine: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
    fontFamily: theme.fonts.body,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    marginTop: 4,
  },
  pageTitle: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  profileLink: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  scoreCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.editorialGlassBorder,
    backgroundColor: theme.colors.editorialGlassFill,
    marginBottom: theme.spacing.sm,
    overflow: "hidden",
  },
  scoreCardAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: theme.colors.primary,
  },
  scoreCardInner: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.layout.cardPadding,
    paddingLeft: theme.layout.cardPadding + 6,
  },
  scoreCardKicker: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.85,
    textTransform: "uppercase",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  scoreMeta: {
    flex: 1,
    minWidth: 0,
  },
  scoreNumber: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  scoreHintFromLatest: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  tapResultsCue: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 6,
    fontFamily: theme.fonts.body,
  },
  noScoreTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  scorePlaceholderSm: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.backgroundAlt,
  },
  scorePlaceholderText: {
    color: theme.colors.textMuted,
    fontSize: 20,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  retestHint: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  secondaryOutlineBtn: {
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md + 4,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.chip,
  },
  secondaryOutlineBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  improveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  improveBtnText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  primaryButton: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md + 6,
    paddingVertical: theme.spacing.sm + 1,
    alignItems: "center",
  },
  primaryButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  wearableConnectedCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  wearableConnectedHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
  },
  wearableConnectedKicker: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  wearableManage: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  wearableConnectedTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  wearableConnectedBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  statCell: {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: 130,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontFamily: theme.fonts.body,
  },
  statValue: {
    marginTop: 4,
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: theme.fonts.mono,
  },
  wearablePromoWrap: {
    borderRadius: theme.borderRadius.lg,
    overflow: "hidden",
    marginBottom: theme.spacing.lg,
    minHeight: 220,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  wearablePromoImage: {
    ...StyleSheet.absoluteFillObject,
  },
  wearablePromoScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 4, 4, 0.72)",
  },
  wearablePromoInner: {
    position: "relative",
    zIndex: 1,
    padding: theme.layout.cardPadding,
    justifyContent: "flex-end",
    minHeight: 220,
  },
  wearablePromoKicker: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  wearablePromoTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  wearablePromoBody: {
    color: "rgba(245, 245, 245, 0.88)",
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    marginTop: theme.spacing.sm,
    maxWidth: 320,
    fontFamily: theme.fonts.body,
  },
  wearablePromoCta: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md + 4,
    paddingVertical: theme.spacing.sm + 2,
    borderRadius: theme.borderRadius.full,
  },
  wearablePromoCtaText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  disclaimerCard: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceDark,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  disclaimerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primary,
    opacity: 0.5,
  },
  disclaimerText: {
    flex: 1,
    color: theme.colors.textMuted,
    fontSize: 9,
    lineHeight: 14,
    fontFamily: theme.fonts.body,
  },
});
