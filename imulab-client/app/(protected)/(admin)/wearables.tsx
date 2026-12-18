import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { theme } from "../../../lib/theme";
import { GARMIN_UNAVAILABLE_REASON, getWearableProviderDefinition } from "../../../lib/wearableProviders";
import type {
  WearableAdminClientSnapshot,
  WearableProviderDefinition,
  WearableProviderFlag,
} from "../../../lib/types";
import {
  getWearableAdminSnapshots,
  getWearableProviderFlags,
  getWearableProviders,
} from "../../../services/api";

export default function AdminWearablesScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<WearableAdminClientSnapshot[]>([]);
  const [providers, setProviders] = useState<WearableProviderDefinition[]>([]);
  const [flags, setFlags] = useState<WearableProviderFlag[]>([]);
  const [loading, setLoading] = useState(true);

  function connectionModeLabel(mode?: WearableProviderDefinition["connectionMode"]) {
    switch (mode) {
      case "native_permissions":
        return "Native permissions";
      case "oauth_cloud":
        return "Cloud OAuth";
      case "sdk_partner":
        return "Partner SDK";
      default:
        return "Unknown";
    }
  }

  function availabilityLabel(status: WearableProviderDefinition["availabilityStatus"]) {
    switch (status) {
      case "live":
        return "Live";
      case "partner_pending":
        return "Partner pending";
      case "planned":
        return "Planned";
      default:
        return "Unknown";
    }
  }

  function featureStateLabel(status?: WearableProviderFlag["state"]) {
    switch (status) {
      case "enabled":
        return "Enabled";
      case "pilot":
        return "Pilot";
      case "hidden":
        return "Hidden";
      default:
        return "Unknown";
    }
  }

  useEffect(() => {
    async function load() {
      const [nextRows, nextProviders, nextFlags] = await Promise.all([
        getWearableAdminSnapshots(),
        getWearableProviders(),
        getWearableProviderFlags(),
      ]);
      setRows(nextRows.filter((row) => row.provider !== "garmin"));
      setProviders(nextProviders.map((provider) =>
        provider.provider === "garmin" ? getWearableProviderDefinition("garmin")! : provider
      ));
      setFlags(nextFlags.map((flag) =>
        flag.provider === "garmin" ? { ...flag, state: "hidden" } : flag
      ));
      setLoading(false);
    }
    void load();
  }, []);

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Wearable Integration Hooks</Text>
        <Text style={styles.subtitle}>
          Admin preview of the provider catalog, sync model, and client-level wearable context.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={80}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Provider Catalog</Text>
          <Text style={styles.meta}>
            {GARMIN_UNAVAILABLE_REASON} Garmin connection claims and metrics are excluded from
            this view until verified sync is available.
          </Text>
          <View style={styles.providerList}>
            {providers.map((provider) => (
              <View key={provider.provider} style={styles.providerRow}>
                <View style={styles.providerCopy}>
                  <Text style={styles.providerName}>{provider.label}</Text>
                  <Text style={styles.providerMeta}>
                    {connectionModeLabel(provider.connectionMode)} · {provider.supportedPlatforms.join(", ")}
                  </Text>
                  <Text style={styles.providerMeta}>
                    Rollout: {featureStateLabel(flags.find((entry) => entry.provider === provider.provider)?.state)}
                  </Text>
                  {provider.cloudProgram ? (
                    <Text style={styles.providerMeta}>Program: {provider.cloudProgram.replace("_", " ")}</Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.providerPill,
                    provider.availabilityStatus === "live"
                      ? styles.connected
                      : styles.providerPending,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {provider.provider === "garmin" ? "Unavailable" : availabilityLabel(provider.availabilityStatus)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Card>
      </AnimatedEntrance>

      {loading ? (
        <AnimatedEntrance delay={120}>
          <Card style={styles.card}>
            <Text style={styles.meta}>Loading wearable snapshots...</Text>
          </Card>
        </AnimatedEntrance>
      ) : (
        rows.map((row, index) => (
          <AnimatedEntrance key={row.clientId} delay={90 + index * 70}>
            <Card style={styles.card}>
              <View style={styles.rowHeader}>
                <Text style={styles.clientName}>{row.clientName}</Text>
                <View
                  style={[
                    styles.statusPill,
                    row.status === "connected" ? styles.connected : styles.disconnected,
                  ]}
                >
                  <Text style={styles.statusText}>{row.status === "connected" ? "Connected" : "Disconnected"}</Text>
                </View>
              </View>
              <Text style={styles.meta}>Provider: {row.providerDefinition?.label ?? row.provider}</Text>
              <Text style={styles.meta}>
                Connection mode: {connectionModeLabel(row.providerDefinition?.connectionMode)}
              </Text>
              <Text style={styles.meta}>Linked partner: {row.linkedPartnerName ?? "None"}</Text>
              <Text style={styles.meta}>
                Last sync: {row.lastSyncedAt ? new Date(row.lastSyncedAt).toLocaleString() : "N/A"}
              </Text>
              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Sleep 7d</Text>
                  <Text style={styles.statValue}>
                    {typeof row.avgSleepHours7d === "number" ? `${row.avgSleepHours7d}h` : "N/A"}
                  </Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Resting HR</Text>
                  <Text style={styles.statValue}>
                    {typeof row.avgRestingHr7d === "number" ? `${row.avgRestingHr7d} bpm` : "N/A"}
                  </Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Steps 7d</Text>
                  <Text style={styles.statValue}>
                    {typeof row.avgSteps7d === "number"
                      ? Math.round(row.avgSteps7d).toLocaleString()
                      : "N/A"}
                  </Text>
                </View>
              </View>
            </Card>
          </AnimatedEntrance>
        ))
      )}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 2,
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
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    lineHeight: 21,
  },
  card: {
    marginBottom: theme.spacing.md,
    backgroundColor: "rgba(18, 18, 18, 0.92)",
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.xs,
  },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
  },
  clientName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  statusPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: theme.spacing.sm,
  },
  providerPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: theme.spacing.sm,
  },
  connected: {
    borderColor: "rgba(34, 197, 94, 0.5)",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
  },
  disconnected: {
    borderColor: "rgba(239, 68, 68, 0.48)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
  },
  providerPending: {
    borderColor: theme.colors.editorialWarmBorder,
    backgroundColor: theme.colors.editorialWarmFill,
  },
  statusText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  meta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
  },
  providerList: {
    marginTop: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  providerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
  },
  providerCopy: {
    flex: 1,
  },
  providerName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  providerMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  statsRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  stat: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
  },
  statValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    marginTop: 3,
  },
});
