import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { FlowStepper, type FlowStep } from "../../../components/FlowStepper";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { WellnessDisclaimer } from "../../../components/WellnessDisclaimer";
import { SYSTEM_ORDER, getSystemForMarker } from "../../../lib/markerSystems";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { DataShareScope, DataShareScopeMode, Marker, Panel, SessionUser } from "../../../lib/types";
import {
  getPanelForClientById,
  getUsersByRole,
  sharePanelWithPartner,
  upsertDataSharingConsent,
} from "../../../services/api";

function plusDaysIso(days: number): string {
  const next = new Date();
  next.setDate(next.getDate() + days);
  return next.toISOString();
}

export default function ShareResultsScreen() {
  const router = useRouter();
  const { panelId } = useLocalSearchParams<{ panelId: string }>();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [practitionerChoices, setPractitionerChoices] = useState<SessionUser[]>([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(null);
  const [scopeMode, setScopeMode] = useState<DataShareScopeMode>("full_panel");
  const [selectedSystems, setSelectedSystems] = useState<string[]>([]);
  const [selectedMarkerIds, setSelectedMarkerIds] = useState<string[]>([]);
  const [durationDays, setDurationDays] = useState<number | null>(90);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [policyRead, setPolicyRead] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  useEffect(() => {
    if (scopeMode === "full_panel") {
      setSelectedSystems([]);
      setSelectedMarkerIds([]);
      return;
    }
    if (scopeMode === "systems") {
      setSelectedMarkerIds([]);
      return;
    }
    setSelectedSystems([]);
  }, [scopeMode]);

  useEffect(() => {
    async function load() {
      if (!user || !panelId) {
        setLoading(false);
        return;
      }
      const [panelData, partners] = await Promise.all([
        getPanelForClientById(panelId, user.id),
        getUsersByRole("partner"),
      ]);
      const linked = partners.filter((entry) => entry.id === user.linkedPartnerId);
      setPanel(panelData);
      setPractitionerChoices(linked);
      setSelectedRecipientId(linked[0]?.id ?? null);
      setLoading(false);
    }
    void load();
  }, [panelId, user]);

  const systems = useMemo(() => {
    if (!panel) return [] as string[];
    const grouped = new Set(panel.markers.map((marker) => getSystemForMarker(marker)));
    return Array.from(grouped).sort((a, b) => {
      const left = SYSTEM_ORDER.indexOf(a as never);
      const right = SYSTEM_ORDER.indexOf(b as never);
      if (left === -1 && right === -1) return a.localeCompare(b);
      if (left === -1) return 1;
      if (right === -1) return -1;
      return left - right;
    });
  }, [panel]);

  const selectedMarkers = useMemo(() => {
    if (!panel) return [] as Marker[];
    if (scopeMode === "full_panel") return panel.markers;
    if (scopeMode === "systems") {
      const allow = new Set(selectedSystems.map((entry) => entry.toLowerCase()));
      return panel.markers.filter((marker) => allow.has(getSystemForMarker(marker).toLowerCase()));
    }
    const allowIds = new Set(selectedMarkerIds.map((entry) => entry.toLowerCase()));
    return panel.markers.filter((marker) => allowIds.has(marker.id.toLowerCase()));
  }, [panel, scopeMode, selectedMarkerIds, selectedSystems]);

  const scopeSelectionMeta = useMemo(() => {
    if (!panel) {
      return { valid: false, helper: "Panel data unavailable." };
    }
    if (scopeMode === "full_panel") {
      return { valid: panel.markers.length > 0, helper: `Sharing all ${panel.markers.length} markers.` };
    }
    if (scopeMode === "systems") {
      return {
        valid: selectedSystems.length > 0,
        helper:
          selectedSystems.length > 0
            ? `${selectedSystems.length} system${selectedSystems.length === 1 ? "" : "s"} selected.`
            : "Choose at least one system.",
      };
    }
    return {
      valid: selectedMarkerIds.length > 0,
      helper:
        selectedMarkerIds.length > 0
          ? `${selectedMarkerIds.length} marker${selectedMarkerIds.length === 1 ? "" : "s"} selected.`
          : "Choose at least one marker.",
    };
  }, [panel, scopeMode, selectedMarkerIds.length, selectedSystems.length]);

  const flowSteps = useMemo(() => {
    const index = step - 1;
    return [
      {
        id: "recipient",
        label: "Choose Clinician",
        state: index > 0 ? "done" : "current",
      },
      {
        id: "scope",
        label: "Share Level",
        state: index > 1 ? "done" : index === 1 ? "current" : "upcoming",
      },
      {
        id: "duration",
        label: "Duration",
        state: index > 2 ? "done" : index === 2 ? "current" : "upcoming",
      },
      {
        id: "consent",
        label: "Agree & Share",
        state: index === 3 ? "current" : "upcoming",
      },
    ] as FlowStep[];
  }, [step]);

  function toggleSystem(system: string) {
    setSelectedSystems((prev) =>
      prev.includes(system) ? prev.filter((entry) => entry !== system) : [...prev, system]
    );
  }

  function toggleMarker(markerId: string) {
    setSelectedMarkerIds((prev) =>
      prev.includes(markerId) ? prev.filter((entry) => entry !== markerId) : [...prev, markerId]
    );
  }

  function buildScope(): DataShareScope {
    if (!panel || scopeMode === "full_panel") {
      return { mode: "full_panel", panelId: panel?.id };
    }
    if (scopeMode === "systems") {
      return {
        mode: "systems",
        panelId: panel.id,
        systems: selectedSystems,
      };
    }
    const selected = panel.markers.filter((marker) => selectedMarkerIds.includes(marker.id));
    return {
      mode: "markers",
      panelId: panel.id,
      markerIds: selected.map((marker) => marker.id),
      markerNames: selected.map((marker) => marker.name),
    };
  }

  function continueStep() {
    if (!panel) return;

    if (step === 1) {
      if (!selectedRecipientId || !user?.linkedPartnerId) {
        Alert.alert("No linked clinician", "Link a clinician first before sharing.");
        return;
      }
      if (selectedRecipientId !== user.linkedPartnerId) {
        Alert.alert("Link required", "Only your linked clinician can receive secure data.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (scopeMode === "systems" && selectedSystems.length === 0) {
        Alert.alert("Selection required", "Choose at least one system.");
        return;
      }
      if (scopeMode === "markers" && selectedMarkerIds.length === 0) {
        Alert.alert("Selection required", "Choose at least one marker.");
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      setStep(4);
    }
  }

  function openPolicy() {
    setShowPolicyModal(true);
    setPolicyRead(true);
  }

  async function agreeAndShare() {
    if (!panel || !user?.linkedPartnerId || !selectedRecipientId) return;
    if (!policyAccepted) {
      Alert.alert("Consent required", "Please accept the data policy to continue.");
      return;
    }
    if (!policyRead) {
      Alert.alert("Policy read required", "Please read the Data Policy before agreeing.");
      return;
    }
    if (selectedRecipientId !== user.linkedPartnerId) {
      Alert.alert("Linked clinician required", "Only your linked clinician can receive this data.");
      return;
    }

    setSharing(true);
    try {
      const scope = buildScope();
      await upsertDataSharingConsent({
        clientId: user.id,
        partnerId: user.linkedPartnerId,
        scope,
        expiresAt: durationDays === null ? undefined : plusDaysIso(durationDays),
      });
      await sharePanelWithPartner(panel.id, user.id, scope);
      Alert.alert("Shared securely", "Your results were shared securely with your clinician.");
      router.back();
    } catch (error) {
      Alert.alert(
        "Share failed",
        error instanceof Error ? error.message : "Unable to share data right now."
      );
    } finally {
      setSharing(false);
    }
  }

  if (loading) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.subtitle}>Preparing share flow...</Text>
      </ScreenScaffold>
    );
  }

  if (!panel) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.subtitle}>Blood test not available.</Text>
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
        <Text style={styles.title}>Share Your Results</Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={35}>
        <WellnessDisclaimer style={{ marginTop: theme.spacing.sm }} />
      </AnimatedEntrance>

      <AnimatedEntrance delay={80}>
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionTitle}>Secure Sharing</Text>
            <View style={styles.sensitiveBadge}>
              <Text style={styles.sensitiveBadgeText}>Sensitive</Text>
            </View>
          </View>
          <FlowStepper steps={flowSteps} />
          <Text style={styles.stageText}>Stage {step} of 4</Text>
          <Text style={styles.metaText}>{selectedMarkers.length} markers selected for sharing.</Text>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance key={`share-step-${step}`} delay={40}>
        <Card style={styles.card}>
          {step === 1 ? (
            <>
              <Text style={styles.stepTitle}>Choose clinician</Text>
              {practitionerChoices.length ? (
                practitionerChoices.map((entry) => {
                  const active = entry.id === selectedRecipientId;
                  return (
                    <TouchableOpacity
                      key={entry.id}
                      style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                      onPress={() => setSelectedRecipientId(entry.id)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.choiceBtnText, active && styles.choiceBtnTextActive]}>
                        {entry.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <Text style={styles.metaText}>No linked clinician found for this account.</Text>
              )}
              <TouchableOpacity
                style={styles.directoryBtn}
                onPress={() => router.push("/link-partner" as never)}
                activeOpacity={0.85}
              >
                <Text style={styles.directoryBtnText}>Open Clinician Directory</Text>
              </TouchableOpacity>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <Text style={styles.stepTitle}>Choose share level</Text>
              <View style={styles.modeRow}>
                <TouchableOpacity
                  style={[styles.modeBtn, scopeMode === "full_panel" && styles.modeBtnActive]}
                  onPress={() => setScopeMode("full_panel")}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>Full Panel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, scopeMode === "systems" && styles.modeBtnActive]}
                  onPress={() => setScopeMode("systems")}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>Selected Systems</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, scopeMode === "markers" && styles.modeBtnActive]}
                  onPress={() => setScopeMode("markers")}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>Selected Markers</Text>
                </TouchableOpacity>
              </View>

              {scopeMode === "systems" ? (
                <View style={styles.chipWrap}>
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
                <View style={styles.chipWrap}>
                  {panel.markers.map((marker) => {
                    const active = selectedMarkerIds.includes(marker.id);
                    return (
                      <TouchableOpacity
                        key={marker.id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => toggleMarker(marker.id)}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{marker.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}
              <Text style={styles.selectionMetaText}>{scopeSelectionMeta.helper}</Text>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <Text style={styles.stepTitle}>Choose duration</Text>
              <View style={styles.modeRow}>
                <TouchableOpacity
                  style={[styles.modeBtn, durationDays === 30 && styles.modeBtnActive]}
                  onPress={() => setDurationDays(30)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>30 days</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, durationDays === 90 && styles.modeBtnActive]}
                  onPress={() => setDurationDays(90)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>90 days</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, durationDays === 365 && styles.modeBtnActive]}
                  onPress={() => setDurationDays(365)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>1 year</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, durationDays === null && styles.modeBtnActive]}
                  onPress={() => setDurationDays(null)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modeBtnText}>No expiry</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <Text style={styles.stepTitle}>Agree and share</Text>
              <Text style={styles.metaText}>
                GDPR notice: you are sharing special-category health data with your linked clinician.
                Confirm only if you agree to data sharing terms.
              </Text>
              <TouchableOpacity
                style={[styles.policyCheckBtn, policyAccepted && styles.policyCheckBtnActive]}
                onPress={() => {
                  if (!policyRead) {
                    Alert.alert(
                      "Read policy first",
                      "Please read the Data Policy before you can agree."
                    );
                    return;
                  }
                  setPolicyAccepted((prev) => !prev);
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.policyCheckMark}>{policyAccepted ? "✓" : "○"}</Text>
                <Text style={styles.policyCheckText}>I agree to the data sharing policy.</Text>
              </TouchableOpacity>
              {!policyRead ? (
                <Text style={styles.policyRequiredText}>
                  You must read the Data Policy before you can agree.
                </Text>
              ) : null}
              <TouchableOpacity style={styles.policyBtn} onPress={openPolicy} activeOpacity={0.85}>
                <Text style={styles.policyBtnText}>Read Data Policy</Text>
              </TouchableOpacity>
            </>
          ) : null}

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.secondaryBtn, step === 1 && styles.disabledBtn]}
              disabled={step === 1}
              onPress={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryBtnText}>Back</Text>
            </TouchableOpacity>
            {step < 4 ? (
              <TouchableOpacity
                style={[styles.primaryBtn, step === 2 && !scopeSelectionMeta.valid && styles.disabledBtn]}
                onPress={continueStep}
                disabled={step === 2 && !scopeSelectionMeta.valid}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Continue</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryBtn, (sharing || !policyAccepted || !selectedMarkers.length) && styles.disabledBtn]}
                onPress={agreeAndShare}
                disabled={sharing || !policyAccepted || !selectedMarkers.length}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>{sharing ? "Sharing..." : "Agree and Share"}</Text>
              </TouchableOpacity>
            )}
          </View>
        </Card>
      </AnimatedEntrance>

      <Modal
        visible={showPolicyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPolicyModal(false)}
      >
        <View style={styles.policyModalBackdrop}>
          <View style={styles.policyModalCard}>
            <View style={styles.policyModalHeader}>
              <Text style={styles.policyModalTitle}>IMULAB Data Policy (GDPR)</Text>
              <TouchableOpacity
                style={styles.policyModalClose}
                onPress={() => setShowPolicyModal(false)}
                activeOpacity={0.85}
              >
                <Text style={styles.policyModalCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator>
              <Text style={styles.policyModalBody}>
                IMULAB processes personal and health data under UK GDPR and applicable data protection
                law for wellness tracking, practitioner collaboration, and service delivery.{"\n\n"}
                Data controller contact:{"\n"}
                Data Protection Officer (DPO){"\n"}
                IMULAB{"\n"}
                Life Sciences and Innovation Centre{"\n"}
                Inverness, IV2 5NA{"\n"}
                Tel: 03450 678 123{"\n"}
                Email: dpo@imulab.co{"\n\n"}
                You can request access, correction, restriction, deletion, and portability of your
                personal data in line with GDPR rights. You can also withdraw consent for sharing at any
                time in the Consent Centre. IMULAB applies proportionate technical and organisational
                safeguards to protect confidentiality, integrity, and availability of your data.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    fontFamily: theme.fonts.body,
  },
  card: {
    marginTop: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  sensitiveBadge: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.45)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
  },
  sensitiveBadgeText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  stageText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textAlign: "center",
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  stepTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  metaText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  choiceBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  choiceBtnActive: {
    borderColor: "rgba(201, 168, 76, 0.4)",
    backgroundColor: theme.colors.accentMuted,
  },
  choiceBtnText: {
    color: theme.colors.textSecondary,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  choiceBtnTextActive: {
    color: theme.colors.text,
  },
  directoryBtn: {
    marginTop: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: 10,
  },
  directoryBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  modeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  modeBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 8,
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
  chipWrap: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  chip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  chipActive: {
    borderColor: "rgba(201, 168, 76, 0.4)",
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
  selectionMetaText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
    marginTop: theme.spacing.sm,
  },
  policyCheckBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  policyCheckBtnActive: {
    borderColor: "rgba(201, 168, 76, 0.4)",
    backgroundColor: theme.colors.accentMuted,
  },
  policyCheckMark: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  policyCheckText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  policyRequiredText: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
    marginTop: theme.spacing.sm,
  },
  policyBtn: {
    marginTop: theme.spacing.sm,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  policyBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  actionRow: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  secondaryBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  primaryBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  policyModalBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlayStrong,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  policyModalCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.lg,
    maxHeight: "80%",
  },
  policyModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  policyModalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
    flex: 1,
  },
  policyModalClose: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  policyModalCloseText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  policyModalBody: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    fontFamily: theme.fonts.body,
  },
});
