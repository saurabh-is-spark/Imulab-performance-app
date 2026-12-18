import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { DeviceHealthAvailability, DeviceHealthInsight } from "../../../lib/deviceHealth";
import { GARMIN_UNAVAILABLE_REASON } from "../../../lib/wearableProviders";
import {
  connectDeviceHealth,
  disconnectDeviceHealth,
  getDeviceHealthAvailability,
  getDeviceHealthInsight,
  openDeviceHealthManagement,
} from "../../../services/deviceHealth";

export default function DeviceHealthScreen() {
  const router = useRouter();
  const { guided } = useLocalSearchParams<{ guided?: string }>();
  const guidedFlow = guided === "1" || guided === "true";
  const { user } = useAuth();
  const [availability, setAvailability] = useState<DeviceHealthAvailability | null>(null);
  const [insight, setInsight] = useState<DeviceHealthInsight | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [guideStep, setGuideStep] = useState(0);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const [nextAvailability, nextInsight] = await Promise.all([
        getDeviceHealthAvailability(),
        getDeviceHealthInsight(user.id),
      ]);
      setAvailability(nextAvailability);
      setInsight(nextInsight);
      setLoading(false);
    }

    void load();
  }, [user]);

  useEffect(() => {
    if (guidedFlow) {
      setGuideStep(0);
    }
  }, [guidedFlow]);

  const isConnected = insight?.status === "connected";

  const metrics = useMemo(
    () => [
      {
        label: "Sleep",
        value:
          typeof insight?.summary.avgSleepHours === "number"
            ? `${insight.summary.avgSleepHours}h avg`
            : "No data",
      },
      {
        label: "Resting HR",
        value:
          typeof insight?.summary.avgRestingHeartRate === "number"
            ? `${insight.summary.avgRestingHeartRate} bpm`
            : "No data",
      },
      {
        label: "HRV",
        value:
          typeof insight?.summary.avgHrv === "number" ? `${insight.summary.avgHrv} ms` : "No data",
      },
      {
        label: "Steps",
        value:
          typeof insight?.summary.avgSteps === "number"
            ? `${Math.round(insight.summary.avgSteps).toLocaleString()} avg`
            : "No data",
      },
      {
        label: "Workout",
        value:
          typeof insight?.summary.totalWorkoutMinutes === "number"
            ? `${insight.summary.totalWorkoutMinutes} min / 7d`
            : "No data",
      },
      {
        label: "SpO2",
        value:
          typeof insight?.summary.latestOxygenSaturation === "number"
            ? `${insight.summary.latestOxygenSaturation}%`
            : "No data",
      },
    ],
    [insight]
  );

  async function handleConnect() {
    if (!user || saving) return;
    setSaving(true);
    try {
      const next = await connectDeviceHealth(user.id);
      setInsight(next);
      setAvailability(await getDeviceHealthAvailability());
      if (guidedFlow && next.status === "connected") {
        Alert.alert(`${next.providerLabel} connected`, "Your home screen will now show wearable context beside blood results.", [
          { text: "Back to home", onPress: () => router.replace("/" as never) },
        ]);
      } else {
        Alert.alert(
          `${next.providerLabel} connected`,
          "Your device health data now sits alongside your IMULAB blood results."
        );
      }
    } catch (error) {
      Alert.alert(
        "Connection failed",
        error instanceof Error ? error.message : "Unable to connect device health right now."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRefresh() {
    if (!user || saving) return;
    setSaving(true);
    try {
      const next = await getDeviceHealthInsight(user.id);
      setInsight(next);
      if (next.status !== "connected" && next.unavailableReason) {
        Alert.alert("Connection update", next.unavailableReason);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleManagePermissions() {
    try {
      await openDeviceHealthManagement();
    } catch (error) {
      Alert.alert(
        "Unable to open settings",
        error instanceof Error ? error.message : "Open your device settings and try again."
      );
    }
  }

  async function handleDisconnect() {
    if (!user || saving) return;
    setSaving(true);
    try {
      const next = await disconnectDeviceHealth(user.id);
      setInsight(next);
      Alert.alert(
        "Connection cleared",
        next.provider === "apple_health"
          ? "The IMULAB link has been cleared. You can also review Apple Health permissions in Settings."
          : "The IMULAB link and Health Connect permissions have been cleared."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.subtitle}>Loading device health…</Text>
      </ScreenScaffold>
    );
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
        <Text style={styles.title}>{availability?.providerLabel ?? "Device Health"}</Text>
        <Text style={styles.subtitle}>
          Link your device health data so IMULAB can place sleep, heart metrics, activity, and oxygen
          saturation beside your blood results.
        </Text>
      </AnimatedEntrance>

      {guidedFlow && !isConnected ? (
        <AnimatedEntrance delay={40}>
          <Card style={styles.guideCard}>
            <Text style={styles.guideStepLabel}>
              Step {guideStep + 1} of 3 · Guided setup
            </Text>
            {guideStep === 0 ? (
              <>
                <Text style={styles.guideTitle}>Why connect</Text>
                <Text style={styles.guideBody}>
                  IMULAB combines blood markers with recent sleep, HRV, and activity so you and your
                  practitioner see a fuller picture, not lab numbers in isolation.
                </Text>
                <TouchableOpacity style={styles.guideNext} onPress={() => setGuideStep(1)} activeOpacity={0.86}>
                  <Text style={styles.guideNextText}>Next</Text>
                </TouchableOpacity>
              </>
            ) : null}
            {guideStep === 1 ? (
              <>
                <Text style={styles.guideTitle}>What we read</Text>
                <Text style={styles.guideBody}>
                  We request read access to Apple Health or Health Connect. Garmin is currently
                  unavailable. You can change permissions any time in your device settings.
                </Text>
                <View style={styles.guideRow}>
                  <TouchableOpacity style={styles.guideBack} onPress={() => setGuideStep(0)} activeOpacity={0.86}>
                    <Text style={styles.guideBackText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.guideNext} onPress={() => setGuideStep(2)} activeOpacity={0.86}>
                    <Text style={styles.guideNextText}>Next</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
            {guideStep === 2 ? (
              <>
                <Text style={styles.guideTitle}>Connect now</Text>
                <Text style={styles.guideBody}>
                  Tap connect below, approve the prompts, then return here. When sync completes, your
                  home screen will show recovery context next to your blood score.
                </Text>
                <View style={styles.guideRow}>
                  <TouchableOpacity style={styles.guideBack} onPress={() => setGuideStep(1)} activeOpacity={0.86}>
                    <Text style={styles.guideBackText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.guideNext}
                    onPress={() => {
                      setGuideStep(2);
                      void handleConnect();
                    }}
                    activeOpacity={0.86}
                    disabled={saving || !availability?.supported}
                  >
                    <Text style={styles.guideNextText}>{saving ? "Working…" : `Connect ${availability?.providerLabel ?? ""}`}</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </Card>
        </AnimatedEntrance>
      ) : null}

      <AnimatedEntrance delay={90}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Connection Status</Text>
          <View
            style={[
              styles.statusPill,
              isConnected ? styles.statusConnected : styles.statusDisconnected,
            ]}
          >
            <Text style={styles.statusPillText}>{isConnected ? "Connected" : "Not Connected"}</Text>
          </View>
          <Text style={styles.metaText}>
            {insight?.connectedAt
              ? `Connected ${new Date(insight.connectedAt).toLocaleString()}`
              : "No active device health link"}
          </Text>
          <Text style={styles.metaText}>
            {insight?.lastSyncedAt
              ? `Last sync ${new Date(insight.lastSyncedAt).toLocaleString()}`
              : availability?.unavailableReason ?? "Connect to enable live wearable context."}
          </Text>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={130}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>7-day data pulled into IMULAB</Text>
          <View style={styles.metricGrid}>
            {metrics.map((metric) => (
              <View key={metric.label} style={styles.metricCard}>
                <Text style={styles.metricLabel}>{metric.label}</Text>
                <Text style={styles.metricValue}>{metric.value}</Text>
              </View>
            ))}
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={170}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <TouchableOpacity
            style={[styles.primaryBtn, saving && styles.btnDisabled]}
            onPress={handleConnect}
            disabled={saving || !availability?.supported}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>
              {saving ? "Working…" : isConnected ? `Refresh ${availability?.providerLabel}` : `Connect ${availability?.providerLabel}`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.secondaryBtn, saving && styles.btnDisabled]}
            onPress={handleManagePermissions}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryBtnText}>Manage Permissions</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tertiaryBtn, saving && styles.btnDisabled]}
            onPress={handleRefresh}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={styles.tertiaryBtnText}>Refresh Data</Text>
          </TouchableOpacity>
          {isConnected ? (
            <TouchableOpacity
              style={[styles.tertiaryBtn, saving && styles.btnDisabled]}
              onPress={handleDisconnect}
              disabled={saving}
              activeOpacity={0.85}
            >
              <Text style={styles.tertiaryBtnText}>Clear Link</Text>
            </TouchableOpacity>
          ) : null}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={210}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Garmin Cloud Connection</Text>
          <Text style={styles.metaText}>
            Status: Unavailable
          </Text>
          <Text style={styles.metaText}>
            {GARMIN_UNAVAILABLE_REASON}
          </Text>
          <TouchableOpacity
            style={[styles.secondaryBtn, saving && styles.btnDisabled]}
            onPress={() => router.push("/garmin-debug" as never)}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryBtnText}>Garmin availability</Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={240}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Why link device health</Text>
          <Text style={styles.metaText}>• Compare blood-test changes against recent recovery and activity patterns.</Text>
          <Text style={styles.metaText}>• Give your practitioner better context before supplement or retest recommendations are sent.</Text>
          <Text style={styles.metaText}>• Build a stronger picture of performance without relying on one wearable brand.</Text>
        </Card>
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing.xl,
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
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
  card: {
    marginTop: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  statusPill: {
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: theme.spacing.sm,
  },
  statusConnected: {
    borderColor: "rgba(34, 197, 94, 0.48)",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
  },
  statusDisconnected: {
    borderColor: "rgba(239, 68, 68, 0.44)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
  },
  statusPillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  metaText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  metricCard: {
    width: "48%",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  metricLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontFamily: theme.fonts.body,
  },
  metricValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    marginTop: 5,
    fontFamily: theme.fonts.mono,
  },
  primaryBtn: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.sm + 2,
    alignItems: "center",
    marginTop: theme.spacing.xs,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  secondaryBtn: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: theme.spacing.sm + 2,
    alignItems: "center",
    marginTop: theme.spacing.sm,
  },
  secondaryBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  tertiaryBtn: {
    borderRadius: theme.borderRadius.full,
    paddingVertical: theme.spacing.sm,
    alignItems: "center",
    marginTop: theme.spacing.xs,
  },
  tertiaryBtnText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  guideCard: {
    marginTop: theme.spacing.md,
    backgroundColor: theme.colors.surfaceDark,
    borderColor: theme.colors.accentBorder,
  },
  guideStepLabel: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  guideTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  guideBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  guideRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: theme.spacing.sm,
  },
  guideNext: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md + 4,
    paddingVertical: theme.spacing.sm + 1,
  },
  guideNextText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  guideBack: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 1,
  },
  guideBackText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  btnDisabled: {
    opacity: 0.55,
  },
});
