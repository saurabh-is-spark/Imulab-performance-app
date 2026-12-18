import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { AuditTimeline } from "../../../components/AuditTimeline";
import { Card } from "../../../components/Card";
import { PressableScale } from "../../../components/PressableScale";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { WellnessDisclaimer } from "../../../components/WellnessDisclaimer";
import { SYSTEM_ORDER, getSystemForMarker } from "../../../lib/markerSystems";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { PRIVACY_POLICY_URL } from "../../../lib/support";
import { theme } from "../../../lib/theme";
import type {
  AuditEvent,
  DataShareScope,
  DataShareScopeMode,
  DataSharingConsent,
  Panel,
  SessionUser,
} from "../../../lib/types";
import {
  getAuditEventsForClient,
  getDataSharingConsent,
  getPanelsByClientId,
  getUsersByRole,
  revokeDataSharingConsent,
  upsertDataSharingConsent,
} from "../../../services/api";

type ExpiryChoice = "none" | "90d";

function plusDaysIso(days: number): string {
  const next = new Date();
  next.setDate(next.getDate() + days);
  return next.toISOString();
}

function consentSummary(consent: DataSharingConsent | null): string {
  if (!consent || consent.revokedAt) {
    return "No active sharing consent.";
  }

  if (consent.scope.mode === "full_panel") {
    return "Sharing full blood-test results with linked practitioner.";
  }

  if (consent.scope.mode === "systems") {
    const systems = consent.scope.systems ?? [];
    if (!systems.length) return "Sharing selected systems.";
    return `Sharing systems: ${systems.join(", ")}.`;
  }

  const markerCount = consent.scope.markerNames?.length ?? consent.scope.markerIds?.length ?? 0;
  return `Sharing ${markerCount} selected marker${markerCount === 1 ? "" : "s"}.`;
}

export default function ConsentCenterScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [partner, setPartner] = useState<SessionUser | null>(null);
  const [panels, setPanels] = useState<Panel[]>([]);
  const [consent, setConsent] = useState<DataSharingConsent | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  const [scopeMode, setScopeMode] = useState<DataShareScopeMode>("full_panel");
  const [selectedSystems, setSelectedSystems] = useState<string[]>([]);
  const [selectedMarkerIds, setSelectedMarkerIds] = useState<string[]>([]);
  const [expiryChoice, setExpiryChoice] = useState<ExpiryChoice>("none");

  const latestPanel = useMemo(() => {
    return panels.slice().sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  }, [panels]);

  const systems = useMemo(() => {
    if (!latestPanel) return [] as string[];
    const map = new Map<string, number>();
    for (const marker of latestPanel.markers) {
      const system = getSystemForMarker(marker);
      map.set(system, (map.get(system) ?? 0) + 1);
    }
    return Array.from(map.keys()).sort((a, b) => {
      const left = SYSTEM_ORDER.indexOf(a as never);
      const right = SYSTEM_ORDER.indexOf(b as never);
      if (left === -1 && right === -1) return a.localeCompare(b);
      if (left === -1) return 1;
      if (right === -1) return -1;
      return left - right;
    });
  }, [latestPanel]);

  const markers = latestPanel?.markers ?? [];

  const hydrateFromConsent = useCallback(
    (existingConsent: DataSharingConsent | null, panel: Panel | null) => {
      if (!existingConsent) {
        setScopeMode("full_panel");
        setSelectedSystems([]);
        setSelectedMarkerIds([]);
        setExpiryChoice("none");
        return;
      }

      setScopeMode(existingConsent.scope.mode);
      setSelectedSystems(existingConsent.scope.systems ?? []);

      if (existingConsent.scope.mode === "markers") {
        const ids = new Set(existingConsent.scope.markerIds ?? []);
        const names = new Set(
          (existingConsent.scope.markerNames ?? []).map((entry) => entry.toLowerCase())
        );
        const panelMarkers = panel?.markers ?? [];
        const resolvedIds = panelMarkers
          .filter((marker) => ids.has(marker.id) || names.has(marker.name.toLowerCase()))
          .map((marker) => marker.id);
        setSelectedMarkerIds(resolvedIds);
      } else {
        setSelectedMarkerIds([]);
      }

      setExpiryChoice(existingConsent.expiresAt ? "90d" : "none");
    },
    []
  );

  const load = useCallback(async () => {
    if (!user || user.role !== "client") {
      setLoading(false);
      return;
    }

    const [partners, panelData] = await Promise.all([
      getUsersByRole("partner"),
      getPanelsByClientId(user.id),
    ]);
    const linkedPartner = partners.find((entry) => entry.id === user.linkedPartnerId) ?? null;
    const latest = panelData.slice().sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;

    const [consentData, auditData] = await Promise.all([
      linkedPartner ? getDataSharingConsent(user.id, linkedPartner.id) : Promise.resolve(null),
      getAuditEventsForClient(user.id, latest ? { panelId: latest.id } : undefined),
    ]);

    setPartner(linkedPartner);
    setPanels(panelData);
    setConsent(consentData);
    setAuditEvents(auditData);
    hydrateFromConsent(consentData, latest);
    setLoading(false);
  }, [hydrateFromConsent, user]);

  useEffect(() => {
    load();
  }, [load]);

  const activeConsent = consent && !consent.revokedAt ? consent : null;
  const isScopeInvalid =
    (scopeMode === "systems" && selectedSystems.length === 0) ||
    (scopeMode === "markers" && selectedMarkerIds.length === 0);

  function toggleSystem(system: string) {
    setSelectedSystems((prev) =>
      prev.includes(system) ? prev.filter((entry) => entry !== system) : [...prev, system]
    );
  }

  function toggleMarker(markerId: string) {
    setSelectedMarkerIds((prev) =>
      prev.includes(markerId)
        ? prev.filter((entry) => entry !== markerId)
        : [...prev, markerId]
    );
  }

  function buildScope(): DataShareScope {
    if (scopeMode === "full_panel") {
      return {
        mode: "full_panel",
        panelId: latestPanel?.id,
      };
    }

    if (scopeMode === "systems") {
      return {
        mode: "systems",
        panelId: latestPanel?.id,
        systems: selectedSystems,
      };
    }

    const selectedMarkers = markers.filter((marker) => selectedMarkerIds.includes(marker.id));
    return {
      mode: "markers",
      panelId: latestPanel?.id,
      markerIds: selectedMarkers.map((marker) => marker.id),
      markerNames: selectedMarkers.map((marker) => marker.name),
    };
  }

  async function handleSaveConsent() {
    if (!user || !partner) return;
    if (!latestPanel) {
      Alert.alert(
        "No blood test available",
        "Order or upload a blood test before setting share consent."
      );
      return;
    }
    if (isScopeInvalid) {
      Alert.alert("Selection required", "Choose at least one system or marker before saving.");
      return;
    }

    setSaving(true);
    try {
      const updated = await upsertDataSharingConsent({
        clientId: user.id,
        partnerId: partner.id,
        scope: buildScope(),
        expiresAt: expiryChoice === "90d" ? plusDaysIso(90) : undefined,
      });
      setConsent(updated);
      const nextAudit = await getAuditEventsForClient(
        user.id,
        latestPanel ? { panelId: latestPanel.id } : undefined
      );
      setAuditEvents(nextAudit);
      Alert.alert("Consent saved", "Data sharing preferences have been updated.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokeConsent() {
    if (!user || !partner) return;

    Alert.alert(
      "Revoke Data Sharing?",
      "Your linked practitioner will lose access to blood-test data until you grant consent again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Revoke",
          style: "destructive",
          onPress: async () => {
            setRevoking(true);
            try {
              const revoked = await revokeDataSharingConsent(user.id, partner.id, user.id);
              setConsent(revoked);
              const nextAudit = await getAuditEventsForClient(
                user.id,
                latestPanel ? { panelId: latestPanel.id } : undefined
              );
              setAuditEvents(nextAudit);
            } finally {
              setRevoking(false);
            }
          },
        },
      ]
    );
  }

  async function openPolicy() {
    const canOpen = await Linking.canOpenURL(PRIVACY_POLICY_URL);
    if (!canOpen) {
      Alert.alert("Policy unavailable", "Contact support@imulab.co for privacy and data-sharing terms.");
      return;
    }
    await Linking.openURL(PRIVACY_POLICY_URL);
  }

  if (loading) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.subtitle}>Loading consent settings...</Text>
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
        <Text style={styles.title}>Data Sharing & Consent</Text>
        <Text style={styles.subtitle}>
          Manage who can access your medical data and exactly what gets shared.
        </Text>
        <View style={styles.sensitiveTag}>
          <Text style={styles.sensitiveTagText}>SENSITIVE MEDICAL DATA</Text>
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance delay={45}>
        <WellnessDisclaimer style={{ marginTop: theme.spacing.sm }} />
      </AnimatedEntrance>

      <AnimatedEntrance delay={80}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.sectionTitle}>Linked Practitioner</Text>
          {partner ? (
            <>
              <Text style={styles.valueTitle}>{partner.name}</Text>
              <Text style={styles.valueSub}>{partner.email}</Text>
              <Text style={styles.valueMeta}>{consentSummary(consent)}</Text>
              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Granted</Text>
                  <Text style={styles.metaValue}>
                    {activeConsent
                      ? new Date(activeConsent.grantedAt).toLocaleString()
                      : "Not granted"}
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Expiry</Text>
                  <Text style={styles.metaValue}>
                    {activeConsent?.expiresAt
                      ? new Date(activeConsent.expiresAt).toLocaleDateString()
                      : "No expiry"}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={styles.valueMeta}>No linked practitioner found.</Text>
          )}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={120}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Consent Scope</Text>
          <Text style={styles.sectionSub}>
            Current blood test:{" "}
            {latestPanel ? `${latestPanel.name} (${latestPanel.date})` : "No blood test"}
          </Text>

          <View style={styles.modeRow}>
            <PressableScale
              onPress={() => setScopeMode("full_panel")}
              containerStyle={[styles.modeBtn, scopeMode === "full_panel" && styles.modeBtnActive]}
            >
              <Text style={styles.modeBtnText}>Share Full Panel</Text>
            </PressableScale>
            <PressableScale
              onPress={() => setScopeMode("systems")}
              containerStyle={[styles.modeBtn, scopeMode === "systems" && styles.modeBtnActive]}
            >
              <Text style={styles.modeBtnText}>Share Systems</Text>
            </PressableScale>
            <PressableScale
              onPress={() => setScopeMode("markers")}
              containerStyle={[styles.modeBtn, scopeMode === "markers" && styles.modeBtnActive]}
            >
              <Text style={styles.modeBtnText}>Share Markers</Text>
            </PressableScale>
          </View>

          {scopeMode === "systems" ? (
            <View style={styles.selectorWrap}>
              {systems.map((system) => {
                const active = selectedSystems.includes(system);
                return (
                  <TouchableOpacity
                    key={system}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => toggleSystem(system)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{system}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {scopeMode === "markers" ? (
            <View style={styles.selectorWrap}>
              {markers.map((marker) => {
                const active = selectedMarkerIds.includes(marker.id);
                return (
                  <TouchableOpacity
                    key={marker.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => toggleMarker(marker.id)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {marker.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          <Text style={[styles.sectionTitle, { marginTop: theme.spacing.md }]}>Consent Expiry</Text>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.expiryBtn, expiryChoice === "none" && styles.modeBtnActive]}
              onPress={() => setExpiryChoice("none")}
              activeOpacity={0.85}
            >
              <Text style={styles.modeBtnText}>No Expiry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.expiryBtn, expiryChoice === "90d" && styles.modeBtnActive]}
              onPress={() => setExpiryChoice("90d")}
              activeOpacity={0.85}
            >
              <Text style={styles.modeBtnText}>90 Days</Text>
            </TouchableOpacity>
          </View>

          <PressableScale
            onPress={handleSaveConsent}
            disabled={!partner || saving || revoking || isScopeInvalid}
            containerStyle={[
              styles.primaryBtn,
              (!partner || saving || revoking || isScopeInvalid) && styles.btnDisabled,
            ]}
          >
            <Text style={styles.primaryBtnText}>{saving ? "Saving..." : "Save Consent"}</Text>
          </PressableScale>

          <PressableScale
            onPress={handleRevokeConsent}
            disabled={!activeConsent || saving || revoking}
            containerStyle={[styles.revokeBtn, (!activeConsent || saving || revoking) && styles.btnDisabled]}
          >
            <Text style={styles.revokeBtnText}>{revoking ? "Revoking..." : "Revoke Consent"}</Text>
          </PressableScale>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={160}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Third-Party Data Sharing Policy</Text>
          <Text style={styles.valueMeta}>
            IMULAB processes special-category health data under GDPR principles of lawfulness, transparency,
            purpose limitation, minimisation, and security. Sharing with practitioners is controlled by your
            explicit consent scope and can be revoked at any time.
          </Text>
          <Text style={styles.valueMeta}>
            For policy details and data rights (access, rectification, deletion, and objection), review the
            policy or contact support@imulab.co.
          </Text>
          <TouchableOpacity style={styles.policyBtn} onPress={openPolicy} activeOpacity={0.85}>
            <Text style={styles.policyBtnText}>Open Data Sharing Policy</Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={190}>
        <Card style={styles.card}>
          <View style={styles.auditHeader}>
            <Text style={styles.sectionTitle}>Audit Timeline</Text>
            <View style={styles.sensitiveTagInline}>
              <Text style={styles.sensitiveTagInlineText}>Read-only</Text>
            </View>
          </View>
          <AuditTimeline
            events={auditEvents}
            title=""
            emptyText="No consent or sharing events yet."
            maxItems={10}
          />
        </Card>
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  backBtn: {
    marginTop: theme.spacing.sm,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
  },
  backBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
  sensitiveTag: {
    alignSelf: "flex-start",
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.45)",
    backgroundColor: "rgba(239, 68, 68, 0.13)",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
  },
  sensitiveTagText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
    letterSpacing: 0.6,
    fontFamily: theme.fonts.body,
  },
  card: {
    marginTop: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  sectionSub: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  valueTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  valueSub: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  valueMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  metaGrid: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  metaItem: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  metaLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  metaValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    marginTop: 3,
    fontFamily: theme.fonts.mono,
  },
  modeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  modeBtn: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 7,
    paddingHorizontal: theme.spacing.md,
  },
  modeBtnActive: {
    borderColor: "rgba(201, 168, 76, 0.4)",
    backgroundColor: theme.colors.accentMuted,
  },
  modeBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  selectorWrap: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  chip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.accentMuted,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  chipTextActive: {
    color: theme.colors.text,
  },
  expiryBtn: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 7,
    paddingHorizontal: theme.spacing.md,
  },
  primaryBtn: {
    marginTop: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: theme.spacing.md,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  revokeBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.4)",
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    alignItems: "center",
    paddingVertical: theme.spacing.md,
  },
  revokeBtnText: {
    color: theme.colors.danger,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  policyBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: theme.spacing.sm + 1,
  },
  policyBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  auditHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.sm,
  },
  sensitiveTagInline: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
  },
  sensitiveTagInlineText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
});
