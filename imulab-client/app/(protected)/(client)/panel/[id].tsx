import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import * as Sharing from "expo-sharing";
import { useAuth } from "../../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../../components/AnimatedEntrance";
import { Card } from "../../../../components/Card";
import { FlowStepper } from "../../../../components/FlowStepper";
import { PressableScale } from "../../../../components/PressableScale";
import { ScreenScaffold } from "../../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../../components/SkeletonBlock";
import { TrendChart } from "../../../../components/TrendChart";
import { WellnessDisclaimer } from "../../../../components/WellnessDisclaimer";
import { MarkerRangeBar } from "../../../../components/MarkerRangeBar";
import { UNREVIEWED_RESULT } from "../../../../features/reviews/reviewPresentation";
import { getMarkerTrendData } from "../../../../lib/markerTrends";
import { formatMarkerValue } from "../../../../lib/markerValue";
import { getMarkerInsight } from "../../../../lib/markerInsights";
import { SYSTEM_ORDER, getSystemForMarker } from "../../../../lib/markerSystems";
import {
  createPanelResultsPdf,
  savePanelPdfToDocuments,
} from "../../../../lib/panelPdf";
import { theme } from "../../../../lib/theme";
import type { Marker, MarkerStatus, Panel } from "../../../../lib/types";
import {
  computeHealthScore,
  getPanelForClientById,
  getPanelsByClientId,
} from "../../../../services/api";

function markerStatusMeta(status: MarkerStatus) {
  if (status === "optimal") {
    return {
      label: "Optimal",
      borderColor: "rgba(34, 197, 94, 0.45)",
      backgroundColor: "rgba(34, 197, 94, 0.12)",
      dotColor: theme.colors.success,
    };
  }
  if (status === "borderline") {
    return {
      label: "Borderline",
      borderColor: "rgba(245, 158, 11, 0.45)",
      backgroundColor: "rgba(245, 158, 11, 0.14)",
      dotColor: theme.colors.warning,
    };
  }
  return {
    label: status === "high" ? "High" : "Low",
    borderColor: "rgba(239, 68, 68, 0.45)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    dotColor: theme.colors.danger,
  };
}

function markerDescription(marker: Marker): string {
  const insight = getMarkerInsight(marker.name);
  const systemLabel = getSystemForMarker(marker).toLowerCase();
  return `${insight.about} In practice, clinicians interpret it alongside related ${systemLabel} markers, symptoms, and training context rather than as a standalone value.`;
}

function markerHighLowContext(marker: Marker): string {
  const insight = getMarkerInsight(marker.name);
  if (marker.status === "optimal") {
    return "Your current result is within the reference range. Keep your current routine and monitor trend over time.";
  }
  if (marker.status === "high") {
    return `${insight.high} Trend over repeat tests is more informative than one isolated result.`;
  }
  if (marker.status === "low") {
    return `${insight.low} Trend over repeat tests is more informative than one isolated result.`;
  }
  return "This marker is near a threshold. Track it on your next blood test and review progression with your clinician.";
}

export default function PanelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [allPanels, setAllPanels] = useState<Panel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSystem, setSelectedSystem] = useState<string>("");
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [view, setView] = useState<"categories" | "markers" | "marker">("categories");
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id || !user) {
        setLoading(false);
        return;
      }

      try {
        const [panelData, all] = await Promise.all([
          getPanelForClientById(id, user.id),
          getPanelsByClientId(user.id),
        ]);

        setPanel(panelData);
        setAllPanels(all);
      } catch {
        setPanel(null);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [id, user]);

  const systemGroups = useMemo(() => {
    if (!panel) return [] as { system: string; markers: Marker[] }[];
    const grouped = new Map<string, Marker[]>();
    for (const marker of panel.markers) {
      const system = getSystemForMarker(marker);
      grouped.set(system, [...(grouped.get(system) ?? []), marker]);
    }
    return Array.from(grouped.entries())
      .sort((a, b) => SYSTEM_ORDER.indexOf(a[0] as never) - SYSTEM_ORDER.indexOf(b[0] as never))
      .map(([system, markers]) => ({ system, markers }));
  }, [panel]);

  useEffect(() => {
    setView("categories");
    setSelectedSystem("");
    setSelectedMarkerId(null);
  }, [id]);

  const selectedMarkers = useMemo(() => {
    return systemGroups.find((entry) => entry.system === selectedSystem)?.markers ?? [];
  }, [selectedSystem, systemGroups]);

  const selectedShareMarkers = useMemo(() => {
    return panel?.markers ?? ([] as Marker[]);
  }, [panel]);

  const pdfActionDisabled = downloadingPdf || selectedShareMarkers.length === 0;

  const trendWidth = useMemo(() => {
    return Math.max(230, Math.min(360, width - theme.spacing.lg * 2 - theme.spacing.lg * 2));
  }, [width]);

  const selectedMarker = useMemo(() => {
    if (!panel || !selectedMarkerId) return null;
    return panel.markers.find((marker) => marker.id === selectedMarkerId) ?? null;
  }, [panel, selectedMarkerId]);

  const flaggedMarkers = useMemo(() => {
    return panel?.markers.filter((marker) => marker.status !== "optimal") ?? [];
  }, [panel]);

  function statusColor(status: MarkerStatus) {
    if (status === "optimal") return theme.colors.success;
    if (status === "borderline") return theme.colors.warning;
    return theme.colors.danger;
  }

  function worstStatus(markers: Marker[]) {
    if (markers.some((m) => m.status === "high" || m.status === "low")) return "high" as const;
    if (markers.some((m) => m.status === "borderline")) return "borderline" as const;
    return "optimal" as const;
  }

  const trendData = useMemo(() => {
    if (!selectedMarker) return [];
    return getMarkerTrendData(allPanels, selectedMarker);
  }, [allPanels, selectedMarker]);

  const sharePreviewSteps = useMemo(
    () => [
      { id: "recipient", label: "Choose Clinician", state: "current" as const },
      { id: "scope", label: "Share Level", state: "upcoming" as const },
      { id: "duration", label: "Duration", state: "upcoming" as const },
      { id: "consent", label: "Agree & Share", state: "upcoming" as const },
    ],
    []
  );

  async function buildPdfForSelectedScope() {
    if (!panel) {
      throw new Error("Blood-test data is unavailable.");
    }
    if (selectedShareMarkers.length === 0) {
      throw new Error("No markers are available for this blood test.");
    }

    return createPanelResultsPdf({
      panel,
      allPanels,
      selectedMarkers: selectedShareMarkers,
      scopeMode: "full_panel",
      clientName: user?.name,
    });
  }

  async function handleDownloadPdfReport() {
    if (!panel) return;

    setDownloadingPdf(true);
    try {
      const report = await buildPdfForSelectedScope();
      const savedUri = await savePanelPdfToDocuments(report.uri, report.filename);
      const canShare = await Sharing.isAvailableAsync();

      Alert.alert(
        "PDF downloaded",
        "Your designed biomarker report has been saved to app documents.",
        canShare
          ? [
              { text: "Done", style: "cancel" },
              {
                text: "Export File",
                onPress: () => {
                  void Sharing.shareAsync(savedUri, {
                    mimeType: "application/pdf",
                    UTI: "com.adobe.pdf",
                    dialogTitle: "Export PDF file",
                  });
                },
              },
            ]
          : [{ text: "Done", style: "cancel" }]
      );
    } catch (error) {
      Alert.alert(
        "PDF download failed",
        error instanceof Error
          ? error.message
          : "Unable to save the blood-test PDF at this time."
      );
    } finally {
      setDownloadingPdf(false);
    }
  }


  if (loading) {
    return (
      <ScreenScaffold scroll contentContainerStyle={styles.content}>
        <View style={styles.loadingHeader}>
          <SkeletonBlock width="62%" height={26} style={{ marginBottom: 12 }} />
          <SkeletonBlock width={110} height={12} />
        </View>

        <Card variant="elevated" style={styles.scoreCard}>
          <SkeletonBlock width={100} height={12} style={{ marginBottom: 14 }} />
          <SkeletonBlock width={84} height={84} radius={42} />
        </Card>

        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={`marker-skeleton-${index}`} style={styles.trendCard}>
            <SkeletonBlock width="45%" height={14} style={{ marginBottom: 10 }} />
            <SkeletonBlock width={120} height={18} />
          </Card>
        ))}
      </ScreenScaffold>
    );
  }

  if (!panel) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.error}>Blood test not found or unavailable.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go back</Text>
        </TouchableOpacity>
      </ScreenScaffold>
    );
  }

  const healthScore = computeHealthScore(panel.markers);

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Card style={styles.summaryStrip}>
          <View style={styles.summaryStripRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.summaryName} numberOfLines={1}>
                {panel.name}
              </Text>
              <Text style={styles.summaryDate}>{panel.date}</Text>
              {flaggedMarkers.length ? (
                <View style={styles.flagRow}>
                  {flaggedMarkers.slice(0, 4).map((marker) => (
                    <View
                      key={`flag-${marker.id}`}
                      style={[
                        styles.flagPill,
                        { borderColor: statusColor(marker.status) },
                      ]}
                    >
                      <Text
                        style={[
                          styles.flagPillText,
                          { color: statusColor(marker.status) },
                        ]}
                        numberOfLines={1}
                      >
                        {marker.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
            <Text style={[styles.summaryScore, { color: statusColor(healthScore >= 80 ? "optimal" : healthScore >= 60 ? "borderline" : "high") }]}>
              {healthScore}
            </Text>
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={60}>
        <WellnessDisclaimer style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.md }} />
      </AnimatedEntrance>

      {view === "categories" ? (
        <AnimatedEntrance delay={95}>
          <Text style={styles.sectionLabel}>Categories</Text>
          {systemGroups.map((group) => {
            const groupWorst = worstStatus(group.markers);
            const groupScore = computeHealthScore(group.markers);
            return (
              <PressableScale
                key={`cat-${group.system}`}
                onPress={() => {
                  setSelectedSystem(group.system);
                  setView("markers");
                }}
              >
                <Card style={styles.categoryCard}>
                  <View style={styles.categoryRow}>
                    <View style={styles.categoryCopy}>
                      <Text style={styles.categoryName} numberOfLines={1}>
                        {group.system}
                      </Text>
                      <Text style={styles.categoryMeta}>{group.markers.length} markers</Text>
                    </View>
                    <View style={styles.categoryRight}>
                      <View style={styles.dotRow}>
                        {group.markers.slice(0, 10).map((m) => (
                          <View
                            key={`dot-${m.id}`}
                            style={[styles.dot, { backgroundColor: statusColor(m.status) }]}
                          />
                        ))}
                      </View>
                      <Text style={[styles.categoryScore, { color: statusColor(groupWorst) }]}>
                        {groupScore}
                      </Text>
                      <Text style={styles.chevron}>›</Text>
                    </View>
                  </View>
                </Card>
              </PressableScale>
            );
          })}
        </AnimatedEntrance>
      ) : null}

      {view === "markers" ? (
        <AnimatedEntrance delay={95}>
          <Card style={styles.categoryHeader}>
            <TouchableOpacity
              style={styles.detailBack}
              onPress={() => {
                setSelectedMarkerId(null);
                setSelectedSystem("");
                setView("categories");
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.detailBackText}>← Back to categories</Text>
            </TouchableOpacity>
            <View style={styles.categoryHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.categoryHeaderName}>{selectedSystem}</Text>
                <Text style={styles.categoryHeaderMeta}>{selectedMarkers.length} markers</Text>
              </View>
              <View style={styles.worstPill}>
                <Text style={styles.worstPillText}>
                  {worstStatus(selectedMarkers) === "optimal"
                    ? "optimal"
                    : worstStatus(selectedMarkers) === "borderline"
                      ? "borderline"
                      : "flagged"}
                </Text>
              </View>
            </View>
          </Card>

          {selectedMarkers.map((marker) => {
            const meta = markerStatusMeta(marker.status);
            return (
              <PressableScale
                key={`marker-${marker.id}`}
                onPress={() => {
                  setSelectedMarkerId(marker.id);
                  setView("marker");
                }}
              >
                <Card style={styles.markerCard}>
                  <View style={styles.markerTopRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.markerName} numberOfLines={2}>
                        {marker.name}
                      </Text>
                      <View
                        style={[
                          styles.statusPillCompact,
                          {
                            borderColor: meta.borderColor,
                            backgroundColor: meta.backgroundColor,
                          },
                        ]}
                      >
                        <View style={[styles.statusDotCompact, { backgroundColor: meta.dotColor }]} />
                        <Text style={[styles.statusTextCompact, { color: meta.dotColor }]}>
                          {meta.label}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.markerValueWrap}>
                      <Text style={[styles.markerValueInline, { color: meta.dotColor }]}>
                        {formatMarkerValue(marker)}
                      </Text>
                      <Text style={styles.markerUnitInline}>{marker.unit}</Text>
                    </View>
                  </View>
                  <View style={styles.rangeChipRow}>
                    {marker.referenceRange ? (
                      <View style={styles.rangeChip}>
                        <Text style={styles.rangeChipLabel}>Standard</Text>
                        <Text style={styles.rangeChipValue} numberOfLines={1}>
                          {marker.referenceRange}
                        </Text>
                      </View>
                    ) : null}
                    {marker.optimalRange ? (
                      <View style={[styles.rangeChip, styles.rangeChipPerformance]}>
                        <Text style={styles.rangeChipLabelPerf}>Performance</Text>
                        <Text style={styles.rangeChipValuePerf} numberOfLines={1}>
                          {marker.optimalRange}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <MarkerRangeBar marker={marker} />
                </Card>
              </PressableScale>
            );
          })}
        </AnimatedEntrance>
      ) : null}

      {view === "marker" && selectedMarker ? (
        <AnimatedEntrance delay={110}>
          <Card style={styles.sectionCard}>
            <TouchableOpacity
              style={styles.detailBack}
              onPress={() => {
                setSelectedMarkerId(null);
                setView("markers");
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.detailBackText}>← Back to {selectedSystem}</Text>
            </TouchableOpacity>
            <WellnessDisclaimer style={{ marginBottom: theme.spacing.md }} />
            <View style={styles.markerHeaderRow}>
              <Text style={styles.markerTitle}>{selectedMarker.name}</Text>
              <View
                style={[
                  styles.statusPill,
                  {
                    borderColor: markerStatusMeta(selectedMarker.status).borderColor,
                    backgroundColor: markerStatusMeta(selectedMarker.status).backgroundColor,
                  },
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: markerStatusMeta(selectedMarker.status).dotColor },
                  ]}
                />
                <Text style={styles.statusText}>{markerStatusMeta(selectedMarker.status).label}</Text>
              </View>
            </View>
            <Text style={styles.markerValue}>
              {formatMarkerValue(selectedMarker)}{" "}
              <Text style={styles.markerUnit}>{selectedMarker.unit}</Text>
            </Text>
            <View style={styles.rangeChipRow}>
              {selectedMarker.referenceRange ? (
                <View style={styles.rangeChip}>
                  <Text style={styles.rangeChipLabel}>Standard</Text>
                  <Text style={styles.rangeChipValue}>{selectedMarker.referenceRange}</Text>
                </View>
              ) : null}
              {selectedMarker.optimalRange ? (
                <View style={[styles.rangeChip, styles.rangeChipPerformance]}>
                  <Text style={styles.rangeChipLabelPerf}>Performance</Text>
                  <Text style={styles.rangeChipValuePerf}>{selectedMarker.optimalRange}</Text>
                </View>
              ) : null}
            </View>
            <MarkerRangeBar marker={selectedMarker} variant="detail" />
            <Text style={styles.markerDescription}>{markerDescription(selectedMarker)}</Text>
            <Text style={styles.markerMeaning}>{markerHighLowContext(selectedMarker)}</Text>
          </Card>
        </AnimatedEntrance>
      ) : null}

      {selectedMarker ? (
        <AnimatedEntrance delay={190}>
          <Card style={styles.trendCard}>
            <Text style={styles.sectionTitle}>Trend</Text>
            {trendData.length >= 2 ? (
              <TrendChart
                data={trendData}
                markerName={selectedMarker.name}
                unit={selectedMarker.unit}
                width={trendWidth}
                height={170}
              />
            ) : (
              <Text style={styles.baselineText}>
                Baseline marker. After your next test, you will see trending data here.
              </Text>
            )}
          </Card>
        </AnimatedEntrance>
      ) : null}

      <AnimatedEntrance delay={210}>
        <Card style={styles.reviewCard}>
          <Text style={styles.sectionTitle}>{UNREVIEWED_RESULT.title}</Text>
          <Text style={styles.reviewStatus}>{UNREVIEWED_RESULT.status}</Text>
          <Text style={styles.reviewSummary}>{UNREVIEWED_RESULT.message}</Text>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={230}>
        <Card variant="elevated" style={styles.shareCard}>
          <View style={styles.shareHeaderRow}>
            <Text style={styles.sectionTitle}>Share Your Results</Text>
            <View style={styles.sensitiveBadge}>
              <Text style={styles.sensitiveBadgeText}>Sensitive</Text>
            </View>
          </View>
          <FlowStepper steps={sharePreviewSteps} />
          <Text style={styles.shareStageText}>Stage 1 of 4</Text>
          <TouchableOpacity
            style={styles.sharePrimaryBtn}
            onPress={() =>
              router.push({
                pathname: "/share-results",
                params: { panelId: panel.id },
              } as never)
            }
            activeOpacity={0.85}
          >
            <Text style={styles.sharePrimaryBtnText}>Continue to Share</Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={255}>
        <Card style={styles.downloadCard}>
          <Text style={styles.sectionTitle}>Download Results PDF</Text>
          <Text style={styles.downloadHint}>
            Export your full blood-test report as a modern PDF document.
          </Text>
          <TouchableOpacity
            style={[styles.pdfActionBtn, pdfActionDisabled && styles.disabledBtn]}
            onPress={handleDownloadPdfReport}
            disabled={pdfActionDisabled}
            activeOpacity={0.85}
          >
            <Text style={styles.pdfActionBtnText}>
              {downloadingPdf ? "Saving..." : "Download PDF"}
            </Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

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
    paddingHorizontal: theme.spacing.xl,
  },
  loadingHeader: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  error: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    textAlign: "center",
    fontFamily: theme.fonts.body,
  },
  backBtn: {
    marginTop: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.chip,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  backBtnText: {
    color: theme.colors.text,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
  summaryStrip: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  summaryStripRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  summaryName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  summaryDate: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  flagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  flagPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: 3,
    paddingHorizontal: theme.spacing.sm,
    maxWidth: 180,
  },
  flagPillText: {
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  summaryScore: {
    fontSize: theme.fontSize.xxl,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  sectionLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  categoryCard: {
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  categoryCopy: {
    flex: 1,
    minWidth: 0,
  },
  categoryName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  categoryMeta: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  categoryRight: {
    alignItems: "flex-end",
    minWidth: 74,
  },
  dotRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 4,
    marginBottom: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryScore: {
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  chevron: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  categoryHeader: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  categoryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  categoryHeaderName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  categoryHeaderMeta: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  worstPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
    paddingVertical: 5,
    paddingHorizontal: theme.spacing.sm,
  },
  worstPillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  markerCard: {
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  markerTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  markerName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  markerValueWrap: {
    alignItems: "flex-end",
    minWidth: 72,
  },
  markerValueInline: {
    fontSize: 22,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  markerUnitInline: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  statusPillCompact: {
    alignSelf: "flex-start",
    marginTop: 6,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 3,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusDotCompact: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusTextCompact: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  rangeChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: theme.spacing.sm,
  },
  rangeChip: {
    flexGrow: 1,
    flexBasis: "46%",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: "rgba(212, 188, 98, 0.28)",
    backgroundColor: "rgba(212, 188, 98, 0.08)",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  rangeChipPerformance: {
    borderColor: "rgba(74, 222, 128, 0.32)",
    backgroundColor: "rgba(74, 222, 128, 0.08)",
  },
  rangeChipLabel: {
    color: theme.colors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  rangeChipLabelPerf: {
    color: theme.colors.success,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  rangeChipValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
    fontFamily: theme.fonts.body,
  },
  rangeChipValuePerf: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  header: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  headerEyebrow: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    marginBottom: 6,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  date: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  scoreCard: {
    alignItems: "center",
    marginBottom: theme.spacing.lg,
  },
  scoreLabel: {
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  reviewCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  reviewStatus: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
    marginTop: theme.spacing.sm,
  },
  reviewSummary: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  shareCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  shareHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.sm,
  },
  sensitiveBadge: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.danger,
    backgroundColor: theme.colors.accentMuted,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
  },
  sensitiveBadgeText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  shareHint: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.md,
  },
  scopeModeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  scopeModeBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
  },
  scopeModeBtnActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
  },
  scopeModeBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    textAlign: "center",
  },
  scopeSummary: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  shareStageText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
    textAlign: "center",
    marginBottom: theme.spacing.sm,
  },
  stepCard: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  stepTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.sm,
  },
  stepMeta: {
    color: theme.colors.text,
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
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
  },
  choiceBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  choiceBtnTextActive: {
    color: theme.colors.text,
  },
  linkDirectoryBtn: {
    marginTop: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 9,
    alignItems: "center",
  },
  linkDirectoryBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  choiceWrap: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  choicePill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  choicePillActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
  },
  choicePillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  choicePillTextActive: {
    color: theme.colors.text,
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
    borderColor: theme.colors.accentBorder,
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
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  policyLinkBtn: {
    marginTop: theme.spacing.sm,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  policyLinkText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  stepActions: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  secondaryStepBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  secondaryStepBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  sharePrimaryBtn: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: theme.spacing.md,
  },
  sharePrimaryBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  externalShareHint: {
    marginTop: theme.spacing.md,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  pdfActionRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  pdfActionBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: 10,
  },
  pdfActionBtnText: {
    color: theme.colors.background,
    fontWeight: "700",
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  pdfActionBtnSecondary: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: 10,
  },
  pdfActionBtnSecondaryText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  sectionCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.sm,
  },
  systemTabs: {
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  systemTab: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    minHeight: 52,
    minWidth: 140,
    justifyContent: "center",
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  systemTabActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
  },
  systemTabText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    textAlign: "center",
    fontFamily: theme.fonts.body,
  },
  systemTabTextActive: {
    color: theme.colors.text,
  },
  swipeHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  systemHint: {
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  markerListItem: {
    marginBottom: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    padding: theme.spacing.md,
  },
  markerListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  markerListName: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
    flex: 1,
  },
  markerListValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.mono,
  },
  markerMiniTrack: {
    height: 8,
    borderRadius: theme.borderRadius.full,
    overflow: "hidden",
    marginTop: theme.spacing.sm,
    position: "relative",
    flexDirection: "row",
  },
  markerMiniSegment: {
    flex: 1,
  },
  markerMiniLow: {
    backgroundColor: "rgba(239, 68, 68, 0.26)",
  },
  markerMiniOptimal: {
    backgroundColor: "rgba(34, 197, 94, 0.26)",
  },
  markerMiniHigh: {
    backgroundColor: "rgba(239, 68, 68, 0.26)",
  },
  markerMiniPointer: {
    position: "absolute",
    top: -3,
    width: 2,
    height: 14,
    borderRadius: 1,
    backgroundColor: theme.colors.text,
  },
  markerHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  markerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
    flex: 1,
  },
  statusPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  markerValue: {
    color: theme.colors.text,
    fontSize: 34,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
    marginTop: theme.spacing.md,
  },
  markerUnit: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
  markerRange: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  markerRangeOptimal: {
    color: theme.colors.accent,
    marginTop: 2,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  markerRangeTrackWrap: {
    marginTop: theme.spacing.md,
  },
  markerRangeTrack: {
    height: 12,
    borderRadius: theme.borderRadius.full,
    overflow: "hidden",
    flexDirection: "row",
    position: "relative",
  },
  markerRangeSegment: {
    flex: 1,
  },
  markerRangeLow: {
    backgroundColor: "rgba(239, 68, 68, 0.25)",
  },
  markerRangeHigh: {
    backgroundColor: "rgba(239, 68, 68, 0.25)",
  },
  markerRangePointer: {
    position: "absolute",
    top: -4,
    width: 3,
    height: 20,
    borderRadius: 2,
    backgroundColor: theme.colors.text,
  },
  markerRangeLabels: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  markerRangeLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  markerDescription: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
    marginTop: theme.spacing.md,
  },
  markerMeaning: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
    marginTop: theme.spacing.md,
  },
  detailBack: {
    alignSelf: "flex-start",
    marginBottom: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
  },
  detailBackText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  trendCard: {
    marginBottom: theme.spacing.lg,
    alignItems: "center",
  },
  downloadCard: {
    marginBottom: theme.spacing.lg,
  },
  downloadHint: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  baselineText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
});
