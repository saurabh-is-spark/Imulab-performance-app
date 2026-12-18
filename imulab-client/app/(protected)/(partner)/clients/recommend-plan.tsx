import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { useAuth } from "../../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../../components/AnimatedEntrance";
import { Card } from "../../../../components/Card";
import { EditorialPillTabs } from "../../../../components/EditorialPillTabs";
import { PressableScale } from "../../../../components/PressableScale";
import { ScreenScaffold } from "../../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../../components/SkeletonBlock";
import { WellnessDisclaimer } from "../../../../components/WellnessDisclaimer";
import {
  IMULAB_PULSE_DISCLAIMER,
  IMULAB_PULSE_NAME,
  PARTNER_NOTES_WELLNESS_HINT,
  PARTNER_PLAN_WELLNESS_COPY,
} from "../../../../lib/imulabPulse";
import { theme } from "../../../../lib/theme";
import type { CarePlan, CoachProgrammeSection, Panel, Product } from "../../../../lib/types";
import {
  createAutoCarePlanDraft,
  getCarePlansForPartnerClient,
  getPanelForPartnerById,
  getProductsCatalog,
  rebuildCarePlanDraftWithAi,
  sendCarePlanToClient,
  updatePartnerCarePlanDraft,
} from "../../../../services/api";

const BUILD_OVERLAY_STEPS = [
  "Reading current biomarkers",
  "Comparing trend direction",
  "Drafting supplement structure",
  "Finalising concise rationale",
] as const;
const BUILD_OVERLAY_MIN_MS = 4200;

type ResultFilter = "all" | "optimal" | "needs_review";

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((version) => version.id === plan.activeVersionId) ?? plan.versions[0];
}

function formatDisplayDate(dateIso: string): string {
  const parsed = new Date(`${dateIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  const day = String(parsed.getUTCDate()).padStart(2, "0");
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const year = parsed.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

function formatTimingLabel(timing: "immediate" | "30d" | "60d" | "90d"): string {
  if (timing === "immediate") return "Now";
  return `In ${timing.replace("d", " days")}`;
}

function programmeSectionFromFields(
  title: string,
  phase: string,
  body: string
): CoachProgrammeSection | null {
  const b = body.trim();
  if (!b) return null;
  return {
    bodyMarkdown: b,
    title: title.trim() || undefined,
    phaseLabel: phase.trim() || undefined,
  };
}

function computeBuilderDataState(panel: Panel | null): {
  mode: "no_data" | "partial_data" | "out_of_range_heavy" | "ready";
  message: string;
} {
  if (!panel) {
    return {
      mode: "no_data",
      message:
        "No blood panel is linked for this member yet. You can still build a wellness plan manually (supplements & programme). For AI-generated stacks from labs, they need to share results in Consent.",
    };
  }
  if (panel.markers.length === 0) {
    return {
      mode: "no_data",
      message: "No biomarker data is available yet. Add blood-test data before generating a supplement plan.",
    };
  }

  const total = panel.markers.length;
  const withRangeContext = panel.markers.filter(
    (marker) => Boolean(marker.referenceRange) || Boolean(marker.optimalRange)
  ).length;
  const nonOptimal = panel.markers.filter((marker) => marker.status !== "optimal").length;

  if (withRangeContext / total < 0.6) {
    return {
      mode: "partial_data",
      message:
        "Partial range context detected. Plan quality may be reduced until more markers include reference/optimal ranges.",
    };
  }

  if (nonOptimal >= 6 || nonOptimal / total >= 0.4) {
    return {
      mode: "out_of_range_heavy",
      message:
        "This panel has a high number of markers needing review. Generate carefully and prioritise conservative wellness guidance.",
    };
  }

  return {
    mode: "ready",
    message: "Data quality checks passed. Builder can generate a wellness-focused supplement draft.",
  };
}

export default function PartnerRecommendPlanScreen() {
  const { clientId, clientName, panelId, refreshAt } = useLocalSearchParams<{
    clientId: string;
    clientName?: string;
    panelId?: string;
    refreshAt?: string;
  }>();
  const { user } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [aiBuilding, setAiBuilding] = useState(false);

  const [pulseIntroVisible, setPulseIntroVisible] = useState(false);
  const [buildOverlayVisible, setBuildOverlayVisible] = useState(false);
  const [buildOverlayStep, setBuildOverlayStep] = useState(0);

  const [sendCompleteVisible, setSendCompleteVisible] = useState(false);
  const [notes, setNotes] = useState("");
  const [notesEnabled, setNotesEnabled] = useState(true);
  const [trainingTitle, setTrainingTitle] = useState("");
  const [trainingPhase, setTrainingPhase] = useState("");
  const [trainingBody, setTrainingBody] = useState("");
  const [nutritionTitle, setNutritionTitle] = useState("");
  const [nutritionPhase, setNutritionPhase] = useState("");
  const [nutritionBody, setNutritionBody] = useState("");
  const [plan, setPlan] = useState<CarePlan | null>(null);
  const [panelContext, setPanelContext] = useState<Panel | null>(null);
  const [catalog, setCatalog] = useState<Product[]>([]);

  const [resultFilter, setResultFilter] = useState<ResultFilter>("all");

  const overlaySpin = useRef(new Animated.Value(0)).current;
  const overlayPulse = useRef(new Animated.Value(0)).current;
  const sendCompleteScale = useRef(new Animated.Value(0.7)).current;
  const stepScales = useRef([
    new Animated.Value(1),
    new Animated.Value(1),
    new Animated.Value(1),
  ]).current;

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "partner" || !clientId) {
        setLoading(false);
        return;
      }

      try {
        const [existingPlans, products] = await Promise.all([
          getCarePlansForPartnerClient(user.id, clientId),
          getProductsCatalog(),
        ]);

        const latestDraft =
          existingPlans.find((entry) =>
            ["draft", "client_countered", "partner_updated", "sent"].includes(entry.status)
          ) ?? null;

        const nextPlan = latestDraft ?? (await createAutoCarePlanDraft(user.id, clientId, panelId));
        const nextPanel = nextPlan.panelId
          ? await getPanelForPartnerById(nextPlan.panelId, user.id)
          : null;

        const nextActive = getActiveVersion(nextPlan);
        const initialNotes = nextActive.recommendationsConfirmedAt ? (nextActive.notes ?? "") : "";

        setCatalog(products);
        setPlan(nextPlan);
        setPanelContext(nextPanel);
        setNotes(initialNotes);
        setNotesEnabled(true);
        setTrainingTitle(nextActive.trainingPlan?.title ?? "");
        setTrainingPhase(nextActive.trainingPlan?.phaseLabel ?? "");
        setTrainingBody(nextActive.trainingPlan?.bodyMarkdown ?? "");
        setNutritionTitle(nextActive.nutritionPlan?.title ?? "");
        setNutritionPhase(nextActive.nutritionPlan?.phaseLabel ?? "");
        setNutritionBody(nextActive.nutritionPlan?.bodyMarkdown ?? "");
        setResultFilter("all");
      } catch (error) {
        Alert.alert(
          "Access restricted",
          error instanceof Error ? error.message : "Unable to open supplement plan builder."
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [clientId, panelId, refreshAt, user]);

  const activeVersion = useMemo(() => (plan ? getActiveVersion(plan) : null), [plan]);

  const productLookup = useMemo(
    () => new Map(catalog.map((product) => [product.id, product])),
    [catalog]
  );

  const planBuilt = useMemo(() => {
    if (!activeVersion) return false;
    return activeVersion.stackItems.length > 0 || activeVersion.testRecommendations.length > 0;
  }, [activeVersion]);

  const hasRetestConfigured = useMemo(() => {
    if (!activeVersion) return false;
    return activeVersion.testRecommendations.some((entry) => Boolean(entry.scheduledFor));
  }, [activeVersion]);

  const planConfirmed = useMemo(() => {
    if (!activeVersion) return false;
    const confirmedAt = Boolean(activeVersion.recommendationsConfirmedAt);
    if (!panelContext) {
      return confirmedAt;
    }
    return confirmedAt && hasRetestConfigured;
  }, [activeVersion, hasRetestConfigured, panelContext]);

  const sendDone = useMemo(
    () => Boolean(plan && (plan.status === "sent" || plan.status === "accepted")) || sendCompleteVisible,
    [plan, sendCompleteVisible]
  );

  const notesReady = !notesEnabled || notes.trim().length > 0;
  const readyToSend = planBuilt && planConfirmed && notesReady;
  const retestRecommendation = useMemo(
    () => activeVersion?.testRecommendations.find((entry) => Boolean(entry.scheduledFor)) ?? null,
    [activeVersion]
  );

  const optimalCount = useMemo(
    () => panelContext?.markers.filter((marker) => marker.status === "optimal").length ?? 0,
    [panelContext]
  );

  const needsReviewCount = useMemo(
    () => panelContext?.markers.filter((marker) => marker.status !== "optimal").length ?? 0,
    [panelContext]
  );

  const filteredMarkers = useMemo(() => {
    if (!panelContext) return [] as Panel["markers"];
    if (resultFilter === "optimal") {
      return panelContext.markers.filter((marker) => marker.status === "optimal");
    }
    if (resultFilter === "needs_review") {
      return panelContext.markers.filter((marker) => marker.status !== "optimal");
    }
    return panelContext.markers;
  }, [panelContext, resultFilter]);

  const builderDataState = useMemo(() => computeBuilderDataState(panelContext), [panelContext]);

  useEffect(() => {
    if (!buildOverlayVisible) {
      overlaySpin.stopAnimation();
      overlayPulse.stopAnimation();
      overlaySpin.setValue(0);
      overlayPulse.setValue(0);
      return;
    }

    const spinLoop = Animated.loop(
      Animated.timing(overlaySpin, {
        toValue: 1,
        duration: 2600,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(overlayPulse, {
          toValue: 1,
          duration: 620,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(overlayPulse, {
          toValue: 0,
          duration: 620,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ])
    );

    spinLoop.start();
    pulseLoop.start();

    const stepTimer = setInterval(() => {
      setBuildOverlayStep((prev) => (prev + 1) % BUILD_OVERLAY_STEPS.length);
    }, 560);

    return () => {
      clearInterval(stepTimer);
      spinLoop.stop();
      pulseLoop.stop();
      overlaySpin.setValue(0);
      overlayPulse.setValue(0);
    };
  }, [buildOverlayVisible, overlayPulse, overlaySpin]);

  useEffect(() => {
    if (!sendCompleteVisible) {
      sendCompleteScale.setValue(0.7);
      return;
    }

    Animated.spring(sendCompleteScale, {
      toValue: 1,
      useNativeDriver: true,
      damping: 9,
      stiffness: 180,
      mass: 0.85,
    }).start();
  }, [sendCompleteScale, sendCompleteVisible]);

  useEffect(() => {
    if (!planBuilt || !planConfirmed || sendDone) {
      stepScales.forEach((value) => value.setValue(1));
      return;
    }

    const animateOne = (value: Animated.Value) =>
      Animated.sequence([
        Animated.timing(value, {
          toValue: 1.08,
          duration: 170,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: 1,
          duration: 190,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);

    Animated.sequence([animateOne(stepScales[0]), animateOne(stepScales[1])]).start();
  }, [planBuilt, planConfirmed, sendDone, stepScales]);

  const overlaySpinForward = overlaySpin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const overlaySpinReverse = overlaySpin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-310deg"],
  });

  const overlayPulseScale = overlayPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.1],
  });

  async function handleStartBuild() {
    if (!plan || !user || user.role !== "partner") return;
    if (builderDataState.mode === "no_data") {
      Alert.alert(
        panelContext ? "No blood data" : "No blood panel linked",
        builderDataState.message
      );
      return;
    }

    setPulseIntroVisible(false);
    setAiBuilding(true);
    setBuildOverlayVisible(true);
    setBuildOverlayStep(0);

    const minimumWait = new Promise((resolve) => setTimeout(resolve, BUILD_OVERLAY_MIN_MS));

    try {
      const [updated] = await Promise.all([
        rebuildCarePlanDraftWithAi(plan.id, user.id),
        minimumWait,
      ]);

      setPlan(updated);
      setNotes("");
      setNotesEnabled(true);
      setBuildOverlayVisible(false);
      setAiBuilding(false);
      Vibration.vibrate(40);

      Alert.alert(
        "Plan built",
        `${IMULAB_PULSE_NAME} built a supplement draft. Next, confirm supplements and retest.`
      );

      router.push({
        pathname: "/(protected)/(partner)/clients/plan-review",
        params: {
          clientId,
          clientName: clientName ?? `Client ${clientId}`,
          planId: updated.id,
          ...(updated.panelId ? { panelId: updated.panelId } : {}),
        },
      });
    } catch (error) {
      await minimumWait;
      setBuildOverlayVisible(false);
      setAiBuilding(false);
      Alert.alert(
        "Build failed",
        error instanceof Error ? error.message : "Unable to build plan right now."
      );
    }
  }

  function openPlanReview() {
    if (!plan) return;
    router.push({
      pathname: "/(protected)/(partner)/clients/plan-review",
      params: {
        clientId,
        clientName: clientName ?? `Client ${clientId}`,
        planId: plan.id,
        ...(plan.panelId ? { panelId: plan.panelId } : {}),
      },
    });
  }

  function handleStepPress(stepIndex: number) {
    if (stepIndex === 0) {
      if (!planBuilt) {
        setPulseIntroVisible(true);
        return;
      }
      openPlanReview();
      return;
    }

    if (stepIndex === 1) {
      if (!planBuilt) {
        Alert.alert("Build plan first", "Complete Step 1 before confirming supplements and retest.");
        return;
      }
      openPlanReview();
      return;
    }

    if (!planConfirmed) {
      Alert.alert("Confirm plan first", "Complete Step 2 before final notes and send.");
    }
  }

  async function handleSaveDraftNotes() {
    if (!plan || !user || user.role !== "partner") return;
    setSaving(true);
    try {
      const updated = await updatePartnerCarePlanDraft(plan.id, user.id, {
        notes: notesEnabled ? notes : "",
        trainingPlan: programmeSectionFromFields(trainingTitle, trainingPhase, trainingBody),
        nutritionPlan: programmeSectionFromFields(nutritionTitle, nutritionPhase, nutritionBody),
      });
      setPlan(updated);
      Alert.alert("Saved", "Draft updated.");
    } finally {
      setSaving(false);
    }
  }

  function handleSendPlan() {
    if (!plan || !user || user.role !== "partner") return;
    if (!readyToSend) {
      Alert.alert(
        "Plan not ready",
        "Complete build, confirm supplements/retest, and add notes before sending."
      );
      return;
    }

    const sendMessage = `${PARTNER_PLAN_WELLNESS_COPY}\n\n${IMULAB_PULSE_DISCLAIMER}\n\nSend this plan to your client now?`;

    Alert.alert("Send wellness plan?", sendMessage, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Send",
        onPress: () => {
          void sendPlanAfterConfirm();
        },
      },
    ]);
  }

  async function sendPlanAfterConfirm() {
    if (!plan || !user || user.role !== "partner") return;
    if (!readyToSend) return;

    setSending(true);
    try {
      const updatedDraft = await updatePartnerCarePlanDraft(plan.id, user.id, {
        notes: notesEnabled ? notes : "",
        trainingPlan: programmeSectionFromFields(trainingTitle, trainingPhase, trainingBody),
        nutritionPlan: programmeSectionFromFields(nutritionTitle, nutritionPhase, nutritionBody),
      });
      const sent = await sendCarePlanToClient(updatedDraft.id, user.id);
      setPlan(sent);
      setSendCompleteVisible(true);
      setTimeout(() => setSendCompleteVisible(false), 2200);
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <ScreenScaffold scroll contentContainerStyle={styles.content}>
        <View style={styles.loadingBlock}>
          <SkeletonBlock width={180} height={24} style={{ marginBottom: 10 }} />
          <SkeletonBlock width="72%" height={13} />
        </View>
        <Card style={styles.sectionCard}>
          <SkeletonBlock width={160} height={14} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="100%" height={56} radius={12} />
        </Card>
      </ScreenScaffold>
    );
  }

  if (!plan || !activeVersion) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.errorText}>Unable to load supplement plan.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </ScreenScaffold>
    );
  }

  const stepState = [planBuilt, planConfirmed, sendDone];

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance delay={20}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{clientName ?? `Client ${clientId}`}</Text>
        <Text style={styles.subtitle}>
          Supplement Plan Builder · {plan.status.replace("_", " ")}
        </Text>
      </AnimatedEntrance>

      {panelContext ? (
        <AnimatedEntrance delay={50}>
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Latest Results</Text>
            <Text style={styles.sectionBody}>
              {panelContext.name} · {formatDisplayDate(panelContext.date)} · {panelContext.markers.length} markers
            </Text>

            <EditorialPillTabs
              kicker="Markers"
              style={{ marginTop: theme.spacing.sm }}
              value={resultFilter}
              onChange={setResultFilter}
              tabs={[
                { value: "all", label: `All · ${panelContext.markers.length}` },
                { value: "optimal", label: `Optimal · ${optimalCount}` },
                { value: "needs_review", label: `Review · ${needsReviewCount}` },
              ]}
            />

            {resultFilter !== "all" ? (
              <View style={styles.contextMarkerList}>
                {filteredMarkers.map((marker) => (
                  <View key={`latest-${marker.id}`} style={styles.contextMarkerPill}>
                    <Text style={styles.contextMarkerPillText}>
                      {marker.name} · {marker.value.toFixed(2)} {marker.unit}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.openResultsBtn}
              onPress={() =>
                router.push({
                  pathname: "/(protected)/(partner)/clients/client-results",
                  params: { clientId, clientName: clientName ?? `Client ${clientId}` },
                })
              }
              activeOpacity={0.85}
            >
              <Text style={styles.openResultsBtnText}>Open Full Results</Text>
            </TouchableOpacity>
          </Card>
        </AnimatedEntrance>
      ) : null}

      <AnimatedEntrance delay={75}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Workflow</Text>
          <View style={styles.stepperRow}>
            {[
              "Build Plan",
              "Confirm Plan (Supplements & Retest)",
              "Notes and Send",
            ].map((label, index) => {
              const done = stepState[index];
              return (
                <TouchableOpacity
                  key={label}
                  style={styles.stepPillPressable}
                  onPress={() => handleStepPress(index)}
                  activeOpacity={0.88}
                >
                  <Animated.View
                    style={[
                      styles.stepPill,
                      done ? styles.stepPillDone : styles.stepPillPending,
                      { transform: [{ scale: stepScales[index] }] },
                    ]}
                  >
                    <View style={[styles.stepDot, done ? styles.stepDotDone : styles.stepDotPending]} />
                    <Text style={[styles.stepLabel, done ? styles.stepLabelDone : styles.stepLabelPending]}>
                      {label}
                    </Text>
                  </Animated.View>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      </AnimatedEntrance>

      {!planBuilt ? (
        <AnimatedEntrance delay={95}>
          <Card variant="elevated" style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Step 1: Build Plan</Text>
            <Text style={styles.sectionBody}>
              {panelContext
                ? `Start with ${IMULAB_PULSE_NAME}. This generates a draft supplement plan from current and previous blood-test context.`
                : `Without shared labs, ${IMULAB_PULSE_NAME} cannot auto-build. Open Confirm Plan to add supplements and programme details manually.`}
            </Text>
            <View
              style={[
                styles.dataStatePill,
                builderDataState.mode === "no_data"
                  ? styles.dataStatePillDanger
                  : builderDataState.mode === "partial_data"
                    ? styles.dataStatePillWarning
                    : builderDataState.mode === "out_of_range_heavy"
                      ? styles.dataStatePillWarning
                      : styles.dataStatePillReady,
              ]}
            >
              <Text style={styles.dataStatePillText}>
                {builderDataState.mode === "no_data"
                  ? "No data"
                  : builderDataState.mode === "partial_data"
                    ? "Partial data"
                    : builderDataState.mode === "out_of_range_heavy"
                      ? "High-risk panel"
                      : "Ready"}
              </Text>
            </View>
            <Text style={styles.dataStateBody}>{builderDataState.message}</Text>
            <PressableScale
              onPress={() => setPulseIntroVisible(true)}
              disabled={aiBuilding || sending || saving || builderDataState.mode === "no_data"}
              containerStyle={[
                styles.primaryBtn,
                (aiBuilding || sending || saving || builderDataState.mode === "no_data") && styles.disabledBtn,
              ]}
            >
              <Text style={styles.primaryBtnText}>{aiBuilding ? "Building..." : "Build Plan"}</Text>
            </PressableScale>
            {!panelContext && !planBuilt ? (
              <PressableScale
                onPress={openPlanReview}
                disabled={aiBuilding || sending || saving}
                containerStyle={[
                  styles.secondaryBtn,
                  { marginTop: theme.spacing.sm },
                  (aiBuilding || sending || saving) && styles.disabledBtn,
                ]}
              >
                <Text style={styles.secondaryBtnText}>Configure plan manually</Text>
              </PressableScale>
            ) : null}
            <Text style={styles.disclaimerText}>{IMULAB_PULSE_DISCLAIMER}</Text>
          </Card>
        </AnimatedEntrance>
      ) : (
        <AnimatedEntrance delay={95}>
          <Card variant="elevated" style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Step 1 Complete: Supplement Plan</Text>
            <Text style={styles.sectionBody}>
              Plan built. Review or edit supplements and retest details before sending.
            </Text>
            {activeVersion.stackItems.length === 0 ? (
              <Text style={styles.emptyPlanText}>No supplements in this draft yet.</Text>
            ) : (
              activeVersion.stackItems.slice(0, 4).map((item) => {
                const product = productLookup.get(item.productId);
                return (
                  <View key={item.id} style={styles.planLineItem}>
                    <Text style={styles.planLineTitle}>
                      {product?.name ?? item.productId}
                    </Text>
                    <Text style={styles.planLineMeta}>
                      {item.quantity} serving{item.quantity > 1 ? "s" : ""} · {formatTimingLabel(item.timing)}
                    </Text>
                    <Text style={styles.planLineReason}>{item.reason}</Text>
                  </View>
                );
              })
            )}
            <PressableScale onPress={openPlanReview} containerStyle={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Edit Plan</Text>
            </PressableScale>
          </Card>
        </AnimatedEntrance>
      )}

      <AnimatedEntrance delay={120}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Step 2: Recommend Supplements & Retest</Text>
          <Text style={styles.sectionBody}>
            Confirm products and retest timing on the next screen, then return here for final notes and send.
          </Text>
          <PressableScale
            onPress={openPlanReview}
            disabled={!planBuilt || sending || saving}
            containerStyle={[
              styles.primaryBtn,
              (!planBuilt || sending || saving) && styles.disabledBtn,
            ]}
          >
            <Text style={styles.primaryBtnText}>
              {planConfirmed ? "Edit Confirmed Plan" : "Open Confirm Plan"}
            </Text>
          </PressableScale>
          <Text style={planConfirmed ? styles.okText : styles.pendingText}>
            {planConfirmed
              ? panelContext
                ? "Plan confirmed: supplements and retest configured."
                : "Plan confirmed: supplements and programme ready."
              : panelContext
                ? "Pending: confirm supplements and retest before sending."
                : "Pending: confirm supplements (and optional retests) before sending."}
          </Text>
          {planConfirmed && retestRecommendation ? (
            <Text style={styles.retestStatusText}>
              {retestRecommendation.purchasedAt
                ? "Retest purchased. Reminder sequence disabled."
                : `Reminders active (${(retestRecommendation.reminderOffsetsDays ?? [14, 10, 7, 3, 1]).join(", ")} days before).`}
            </Text>
          ) : null}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={132}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Programme: training & nutrition</Text>
          <Text style={styles.sectionBody}>
            Plain text for now, clients see this on <Text style={styles.inlineStrong}>Your plan</Text>. Leave blank
            if not relevant. File uploads will follow.
          </Text>
          <Text style={styles.programmeFieldLabel}>Training, title (optional)</Text>
          <TextInput
            value={trainingTitle}
            onChangeText={setTrainingTitle}
            style={styles.programmeInputShort}
            placeholder="e.g. Hyrox block / off-season strength"
            placeholderTextColor={theme.colors.textMuted}
            editable={!saving && !sending}
          />
          <Text style={styles.programmeFieldLabel}>Training, phase label (optional)</Text>
          <TextInput
            value={trainingPhase}
            onChangeText={setTrainingPhase}
            style={styles.programmeInputShort}
            placeholder="e.g. Week 1-4"
            placeholderTextColor={theme.colors.textMuted}
            editable={!saving && !sending}
          />
          <Text style={styles.programmeFieldLabel}>Training, plan</Text>
          <TextInput
            value={trainingBody}
            onChangeText={setTrainingBody}
            multiline
            style={styles.programmeInputMultiline}
            placeholder="Sessions, loads, conditioning notes…"
            placeholderTextColor={theme.colors.textMuted}
            textAlignVertical="top"
            editable={!saving && !sending}
          />
          <Text style={styles.programmeFieldLabel}>Nutrition, title (optional)</Text>
          <TextInput
            value={nutritionTitle}
            onChangeText={setNutritionTitle}
            style={styles.programmeInputShort}
            placeholder="e.g. Mini-cut / performance fuel"
            placeholderTextColor={theme.colors.textMuted}
            editable={!saving && !sending}
          />
          <Text style={styles.programmeFieldLabel}>Nutrition, phase label (optional)</Text>
          <TextInput
            value={nutritionPhase}
            onChangeText={setNutritionPhase}
            style={styles.programmeInputShort}
            placeholder="e.g. Phase A"
            placeholderTextColor={theme.colors.textMuted}
            editable={!saving && !sending}
          />
          <Text style={styles.programmeFieldLabel}>Nutrition, plan</Text>
          <TextInput
            value={nutritionBody}
            onChangeText={setNutritionBody}
            multiline
            style={styles.programmeInputMultiline}
            placeholder="Meal structure, targets, practical notes…"
            placeholderTextColor={theme.colors.textMuted}
            textAlignVertical="top"
            editable={!saving && !sending}
          />
          <PressableScale
            onPress={handleSaveDraftNotes}
            disabled={saving || sending}
            containerStyle={[styles.secondaryBtn, (saving || sending) && styles.disabledBtn]}
          >
            <Text style={styles.secondaryBtnText}>{saving ? "Saving..." : "Save programme draft"}</Text>
          </PressableScale>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={145}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Step 3: Notes and Send</Text>
          <Text style={styles.sectionBody}>
            Add a concise wellness-focused note (optional). Plans are non-diagnostic; avoid prescribing or diagnostic
            language. Send once the first two steps are completed.
          </Text>
          {planConfirmed ? (
            <>
              <WellnessDisclaimer
                message={`${PARTNER_PLAN_WELLNESS_COPY} ${IMULAB_PULSE_DISCLAIMER}`}
                style={{ marginBottom: theme.spacing.sm }}
              />
              <Text style={styles.notesHint}>{PARTNER_NOTES_WELLNESS_HINT}</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                style={styles.notesInput}
                placeholder="e.g. wellness tips aligned with their markers (not medical advice)…"
                placeholderTextColor={theme.colors.textMuted}
                editable={notesEnabled}
              />
              <PressableScale
                onPress={() => {
                  const next = !notesEnabled;
                  setNotesEnabled(next);
                  if (!next) {
                    setNotes("");
                  }
                }}
                disabled={saving || sending}
                containerStyle={[styles.secondaryBtn, (saving || sending) && styles.disabledBtn]}
              >
                <Text style={styles.secondaryBtnText}>
                  {notesEnabled ? "Disable Notes" : "Enable Notes"}
                </Text>
              </PressableScale>
              <PressableScale
                onPress={handleSendPlan}
                disabled={!readyToSend || sending || saving}
                containerStyle={[
                  styles.primaryBtn,
                  (!readyToSend || sending || saving) && styles.disabledBtn,
                ]}
              >
                <Text style={styles.primaryBtnText}>{sending ? "Sending..." : "Send Supplement Plan"}</Text>
              </PressableScale>
              <PressableScale
                onPress={handleSaveDraftNotes}
                disabled={saving || sending}
                containerStyle={[styles.secondaryBtn, (saving || sending) && styles.disabledBtn]}
              >
                <Text style={styles.secondaryBtnText}>{saving ? "Saving..." : "Save Draft"}</Text>
              </PressableScale>
            </>
          ) : (
            <View style={styles.stepLockedWrap}>
              <Text style={styles.stepLockedText}>
                Complete Step 2 first. Notes and send unlock after plan confirmation.
              </Text>
            </View>
          )}
          <Text style={readyToSend ? styles.okText : styles.pendingText}>
            {readyToSend
              ? "Ready to send."
              : !planConfirmed
                ? "Complete Step 2 to unlock send."
                : notesEnabled
                  ? "Add notes or disable notes to unlock send."
                  : "Enable notes if needed, or send now."}
          </Text>
        </Card>
      </AnimatedEntrance>

      <Modal
        transparent
        animationType="fade"
        visible={pulseIntroVisible}
        statusBarTranslucent
        onRequestClose={() => setPulseIntroVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Hey there, {IMULAB_PULSE_NAME} here.</Text>
            <Text style={styles.modalBody}>
              I&apos;ll build a supplement plan using available blood-test results.
            </Text>
            <Text style={styles.modalBody}>Let&apos;s get started.</Text>

            <PressableScale
              onPress={handleStartBuild}
              disabled={aiBuilding || builderDataState.mode === "no_data"}
              containerStyle={[
                styles.primaryBtn,
                (aiBuilding || builderDataState.mode === "no_data") && styles.disabledBtn,
              ]}
            >
              <Text style={styles.primaryBtnText}>{aiBuilding ? "Building..." : "Build Plan"}</Text>
            </PressableScale>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => setPulseIntroVisible(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </TouchableOpacity>

            <Text style={styles.modalDisclaimer}>{IMULAB_PULSE_DISCLAIMER}</Text>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        animationType="fade"
        visible={sendCompleteVisible}
        statusBarTranslucent
        onRequestClose={() => setSendCompleteVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Animated.View style={[styles.completeCard, { transform: [{ scale: sendCompleteScale }] }]}>
            <Text style={styles.completeIcon}>✓</Text>
            <Text style={styles.completeTitle}>Supplement Plan Sent</Text>
            <Text style={styles.completeBody}>Client can now review and respond in-app.</Text>
          </Animated.View>
        </View>
      </Modal>

      <Modal
        transparent
        animationType="fade"
        visible={buildOverlayVisible}
        statusBarTranslucent
        onRequestClose={() => undefined}
      >
        <View style={styles.buildOverlayBackdrop}>
          <Animated.View
            style={[
              styles.buildRingOne,
              {
                transform: [{ rotate: overlaySpinForward }, { scale: overlayPulseScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.buildRingTwo,
              {
                transform: [{ rotate: overlaySpinReverse }, { scale: overlayPulseScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.buildRingThree,
              {
                transform: [{ rotate: overlaySpinForward }, { scale: overlayPulseScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.buildCore,
              {
                transform: [{ scale: overlayPulseScale }],
              },
            ]}
          />
          <View style={styles.buildOverlayTextWrap}>
            <Text style={styles.buildOverlayTitle}>Building Plan</Text>
            <Text style={styles.buildOverlayBody}>{BUILD_OVERLAY_STEPS[buildOverlayStep]}</Text>
          </View>
        </View>
      </Modal>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 3,
  },
  center: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  loadingBlock: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
  },
  errorText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    marginBottom: theme.spacing.md,
  },
  backBtn: {
    marginTop: theme.spacing.lg,
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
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
    marginTop: theme.spacing.md,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    textTransform: "capitalize",
  },
  sectionCard: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.xs,
  },
  sectionBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.sm,
  },
  contextMarkerList: {
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  contextMarkerPill: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
  },
  contextMarkerPillText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "600",
  },
  openResultsBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: 10,
    marginTop: theme.spacing.xs,
  },
  openResultsBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  stepperRow: {
    gap: theme.spacing.sm,
  },
  stepPillPressable: {
    borderRadius: theme.borderRadius.md,
  },
  stepPill: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  stepPillDone: {
    borderColor: "rgba(34, 197, 94, 0.55)",
    backgroundColor: "rgba(34, 197, 94, 0.16)",
  },
  stepPillPending: {
    borderColor: "rgba(239, 68, 68, 0.52)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
  },
  stepDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  stepDotDone: {
    backgroundColor: theme.colors.success,
  },
  stepDotPending: {
    backgroundColor: theme.colors.danger,
  },
  stepLabel: {
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  stepLabelDone: {
    color: theme.colors.text,
  },
  stepLabelPending: {
    color: "rgba(255, 190, 190, 0.98)",
  },
  primaryBtn: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.xs,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
  },
  secondaryBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    marginTop: theme.spacing.sm,
  },
  secondaryBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  disabledBtn: {
    opacity: 0.45,
  },
  disclaimerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 17,
    marginTop: theme.spacing.sm,
  },
  dataStatePill: {
    alignSelf: "flex-start",
    marginBottom: theme.spacing.xs,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  dataStatePillReady: {
    borderColor: "rgba(34, 197, 94, 0.55)",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
  },
  dataStatePillWarning: {
    borderColor: "rgba(245, 158, 11, 0.55)",
    backgroundColor: "rgba(245, 158, 11, 0.16)",
  },
  dataStatePillDanger: {
    borderColor: "rgba(239, 68, 68, 0.55)",
    backgroundColor: "rgba(239, 68, 68, 0.16)",
  },
  dataStatePillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.35,
    fontFamily: theme.fonts.body,
  },
  dataStateBody: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  emptyPlanText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.xs,
  },
  planLineItem: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
    marginBottom: theme.spacing.xs,
  },
  planLineTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  planLineMeta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  planLineReason: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    lineHeight: 17,
  },
  notesHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 17,
    marginBottom: theme.spacing.xs,
  },
  notesInput: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    minHeight: 110,
    textAlignVertical: "top",
    color: theme.colors.text,
    padding: theme.spacing.md,
    marginTop: theme.spacing.xs,
  },
  inlineStrong: {
    fontWeight: "700",
    color: theme.colors.text,
  },
  programmeFieldLabel: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
    fontSize: theme.editorial.kickerSize,
    fontWeight: "600",
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    color: theme.editorial.kickerColor,
  },
  programmeInputShort: {
    borderRadius: theme.borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.editorial.ruleColor,
    backgroundColor: "rgba(255,255,255,0.03)",
    color: theme.colors.text,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    fontSize: theme.fontSize.sm,
  },
  programmeInputMultiline: {
    borderRadius: theme.borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.editorial.ruleColor,
    backgroundColor: "rgba(255,255,255,0.03)",
    minHeight: 120,
    color: theme.colors.text,
    padding: theme.spacing.md,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.xs,
  },
  pendingText: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
    fontWeight: "700",
  },
  okText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
    fontWeight: "700",
  },
  retestStatusText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
    lineHeight: 18,
  },
  stepLockedWrap: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  stepLockedText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(12, 12, 12, 0.84)",
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: "rgba(20, 20, 20, 0.97)",
    padding: theme.spacing.lg,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    marginBottom: theme.spacing.sm,
  },
  modalBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.xs,
  },
  modalDisclaimer: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 17,
    marginTop: theme.spacing.sm,
  },
  completeCard: {
    width: "84%",
    maxWidth: 320,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.55)",
    backgroundColor: "rgba(8, 24, 16, 0.96)",
    padding: theme.spacing.lg,
    alignItems: "center",
  },
  completeIcon: {
    color: theme.colors.success,
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 4,
  },
  completeTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
  },
  completeBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    textAlign: "center",
    lineHeight: 20,
  },
  buildOverlayBackdrop: {
    flex: 1,
    backgroundColor: "rgba(12, 12, 12, 0.985)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  buildRingOne: {
    position: "absolute",
    width: 320,
    height: 320,
    borderWidth: 1.5,
    borderColor: theme.colors.panelBorderMuted,
    borderTopLeftRadius: 192,
    borderTopRightRadius: 112,
    borderBottomLeftRadius: 96,
    borderBottomRightRadius: 180,
  },
  buildRingTwo: {
    position: "absolute",
    width: 252,
    height: 252,
    borderWidth: 1,
    borderColor: "rgba(243, 243, 243, 0.42)",
    borderTopLeftRadius: 86,
    borderTopRightRadius: 162,
    borderBottomLeftRadius: 178,
    borderBottomRightRadius: 90,
  },
  buildRingThree: {
    position: "absolute",
    width: 198,
    height: 198,
    borderWidth: 1,
    borderColor: theme.colors.panelBorderSoft,
    borderTopLeftRadius: 100,
    borderTopRightRadius: 62,
    borderBottomLeftRadius: 76,
    borderBottomRightRadius: 124,
  },
  buildCore: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "rgba(243, 243, 243, 0.82)",
    marginBottom: 168,
  },
  buildOverlayTextWrap: {
    position: "absolute",
    bottom: 100,
    width: "100%",
    alignItems: "center",
  },
  buildOverlayTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  buildOverlayBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 280,
  },
});
