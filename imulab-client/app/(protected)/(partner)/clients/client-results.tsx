import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../../components/AnimatedEntrance";
import { Card } from "../../../../components/Card";
import { EditorialPillTabs } from "../../../../components/EditorialPillTabs";
import { HealthScoreBadge } from "../../../../components/HealthScoreBadge";
import { PressableScale } from "../../../../components/PressableScale";
import { ScreenScaffold } from "../../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../../components/SkeletonBlock";
import { TrendChart } from "../../../../components/TrendChart";
import { formatGbp } from "../../../../lib/currency";
import { IN_APP_PRIVACY_POLICY_PATH } from "../../../../lib/support";
import { SYSTEM_ORDER, getSystemForMarker } from "../../../../lib/markerSystems";
import { getMarkerTrendData } from "../../../../lib/markerTrends";
import { formatMarkerValue } from "../../../../lib/markerValue";
import { theme } from "../../../../lib/theme";
import type { DataShareScope, Marker, MarkerStatus, Panel, Product, ProductOrder } from "../../../../lib/types";
import {
  computeHealthScore,
  getDataSharingConsent,
  getPanelsForPartnerClient,
  getProductOrdersForPartnerClient,
  getProductsCatalog,
} from "../../../../services/api";

/** SecureStore allows only [A-Za-z0-9._-], no colons. */
function partnerPrivacyGateStorageKey(partnerUserId: string, clientIdValue: string): string {
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `partner-privacy-gate-v1.${safe(partnerUserId)}.${safe(clientIdValue)}`;
}

type MarkerViewFilter = "all" | "optimal" | "needs_review";

function parseIsoDate(input: string): Date {
  const date = new Date(`${input}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function formatDisplayDate(date: string): string {
  const parsed = parseIsoDate(date);
  const day = String(parsed.getUTCDate()).padStart(2, "0");
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const year = parsed.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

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

function markerMeaning(marker: Marker): string {
  if (marker.status === "optimal") {
    return "This marker is currently in the target range for this client profile.";
  }
  if (marker.status === "borderline") {
    return "This marker sits close to the edge of target range and should be monitored across retests.";
  }
  if (marker.status === "high") {
    return "This marker is above target range. Use coaching notes and care plan actions to reduce risk.";
  }
  return "This marker is below target range. Consider targeted support and schedule a follow-up retest.";
}

function formatShortDate(date: string): string {
  return parseIsoDate(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function markerAllowedByScope(marker: Marker, scope: DataShareScope): boolean {
  if (scope.mode === "none") return false;
  if (scope.mode === "full_panel") return true;

  if (scope.mode === "systems") {
    const systems = new Set((scope.systems ?? []).map((entry) => entry.toLowerCase()));
    return systems.has(getSystemForMarker(marker).toLowerCase());
  }

  const markerIds = new Set((scope.markerIds ?? []).map((entry) => entry.toLowerCase()));
  const markerNames = new Set((scope.markerNames ?? []).map((entry) => entry.toLowerCase()));
  return markerIds.has(marker.id.toLowerCase()) || markerNames.has(marker.name.toLowerCase());
}

function applyConsentScopeToPanels(panels: Panel[], scope: DataShareScope): Panel[] {
  if (scope.mode === "none") return [];
  const basePanels = scope.panelId ? panels.filter((panel) => panel.id === scope.panelId) : panels;

  return basePanels
    .map((panel) => ({
      ...panel,
      markers: panel.markers.filter((marker) => markerAllowedByScope(marker, scope)),
    }))
    .filter((panel) => panel.markers.length > 0);
}

export default function ClientResultsScreen() {
  const router = useRouter();
  const { clientId, clientName } = useLocalSearchParams<{
    clientId: string;
    clientName?: string;
  }>();
  const { user } = useAuth();
  const [panels, setPanels] = useState<Panel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPanel, setSelectedPanel] = useState<Panel | null>(null);
  const [selectedSystem, setSelectedSystem] = useState("");
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [markerFilter, setMarkerFilter] = useState<MarkerViewFilter>("all");
  const [privacyGateVisible, setPrivacyGateVisible] = useState(false);
  const [privacyGateChecked, setPrivacyGateChecked] = useState(false);
  const [privacyGateAcknowledged, setPrivacyGateAcknowledged] = useState(false);
  const [productOrders, setProductOrders] = useState<ProductOrder[]>([]);
  const [catalog, setCatalog] = useState<Product[]>([]);

  useEffect(() => {
    async function load() {
      if (!clientId || !user || user.role !== "partner") {
        setPanels([]);
        setLoading(false);
        return;
      }

      const [data, consent] = await Promise.all([
        getPanelsForPartnerClient(user.id, clientId),
        getDataSharingConsent(clientId, user.id),
      ]);

      if (!consent) {
        setPanels([]);
        setLoading(false);
        return;
      }

      setPanels(applyConsentScopeToPanels(data, consent.scope));
      setLoading(false);

      if (consent.scope.mode === "none") {
        setPrivacyGateAcknowledged(true);
        setPrivacyGateVisible(false);
        return;
      }

      const gateKey = partnerPrivacyGateStorageKey(user.id, clientId);
      const seen = await SecureStore.getItemAsync(gateKey);
      if (!seen) {
        setPrivacyGateVisible(true);
      } else {
        setPrivacyGateAcknowledged(true);
      }
    }

    load();
  }, [clientId, user]);

  useEffect(() => {
    if (!clientId || !user || user.role !== "partner") {
      setProductOrders([]);
      setCatalog([]);
      return;
    }

    let cancelled = false;

    async function loadOrders() {
      if (!user) return;
      try {
        const [ordersData, catalogData] = await Promise.all([
          getProductOrdersForPartnerClient(user.id, clientId),
          getProductsCatalog(),
        ]);
        if (!cancelled) {
          setProductOrders(ordersData);
          setCatalog(catalogData);
        }
      } catch {
        if (!cancelled) {
          setProductOrders([]);
        }
      }
    }

    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [clientId, user]);

  async function acknowledgePrivacyGate() {
    if (!user || !clientId || !privacyGateChecked) return;
    const gateKey = partnerPrivacyGateStorageKey(user.id, clientId);
    await SecureStore.setItemAsync(gateKey, "1");
    setPrivacyGateAcknowledged(true);
    setPrivacyGateVisible(false);
  }

  const systemGroups = useMemo(() => {
    if (!selectedPanel) return [] as { system: string; markers: Marker[] }[];
    const grouped = new Map<string, Marker[]>();
    for (const marker of selectedPanel.markers) {
      const system = getSystemForMarker(marker);
      grouped.set(system, [...(grouped.get(system) ?? []), marker]);
    }

    return Array.from(grouped.entries())
      .sort((a, b) => SYSTEM_ORDER.indexOf(a[0] as never) - SYSTEM_ORDER.indexOf(b[0] as never))
      .map(([system, markers]) => ({ system, markers }));
  }, [selectedPanel]);

  useEffect(() => {
    if (!systemGroups.length) {
      setSelectedSystem("");
      return;
    }
    if (!selectedSystem || !systemGroups.some((entry) => entry.system === selectedSystem)) {
      setSelectedSystem(systemGroups[0].system);
    }
  }, [selectedSystem, systemGroups]);

  useEffect(() => {
    setSelectedMarkerId(null);
    setMarkerFilter("all");
  }, [selectedPanel?.id]);

  useEffect(() => {
    if (!selectedPanel) return;
    if (!panels.some((panel) => panel.id === selectedPanel.id)) {
      setSelectedPanel(null);
      setSelectedMarkerId(null);
      setMarkerFilter("all");
    }
  }, [panels, selectedPanel]);

  const selectedMarkers = useMemo(() => {
    return systemGroups.find((entry) => entry.system === selectedSystem)?.markers ?? [];
  }, [selectedSystem, systemGroups]);

  const selectedMarker = useMemo(() => {
    if (!selectedPanel || !selectedMarkerId) return null;
    return selectedPanel.markers.find((marker) => marker.id === selectedMarkerId) ?? null;
  }, [selectedMarkerId, selectedPanel]);

  const markerTrendData = useMemo(() => {
    if (!selectedMarker || !selectedPanel) return [];
    return getMarkerTrendData(panels, selectedMarker, selectedPanel.date);
  }, [panels, selectedMarker, selectedPanel]);

  const markersForList = useMemo(() => {
    if (!selectedPanel) return [] as Marker[];

    if (markerFilter === "optimal") {
      return selectedPanel.markers.filter((marker) => marker.status === "optimal");
    }

    if (markerFilter === "needs_review") {
      return selectedPanel.markers.filter((marker) => marker.status !== "optimal");
    }

    return selectedMarkers;
  }, [markerFilter, selectedMarkers, selectedPanel]);

  const productLookup = useMemo(
    () => new Map(catalog.map((product) => [product.id, product])),
    [catalog]
  );

  if (loading) {
    return (
      <ScreenScaffold scroll contentContainerStyle={styles.content}>
        <View style={styles.loadingHeader}>
          <SkeletonBlock width="44%" height={20} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="70%" height={12} />
        </View>
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={`client-result-skeleton-${index}`} style={styles.card}>
            <SkeletonBlock width="52%" height={15} style={{ marginBottom: 10 }} />
            <SkeletonBlock width={100} height={12} />
          </Card>
        ))}
      </ScreenScaffold>
    );
  }

  const name = clientName ?? `Client ${clientId}`;
  const latestPanelId = panels
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.id;
  const planPanelId = selectedPanel?.id ?? latestPanelId;
  const optimalCount = selectedPanel
    ? selectedPanel.markers.filter((marker) => marker.status === "optimal").length
    : 0;
  const needsReviewCount = selectedPanel
    ? selectedPanel.markers.filter((marker) => marker.status !== "optimal").length
    : 0;

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.subtitle}>
          Review biomarker results first, then add coach comment and supplement recommendations.
        </Text>
        <TouchableOpacity
          style={styles.planBtn}
          onPress={() =>
            router.push({
              pathname: "/(protected)/(partner)/clients/recommend-plan",
              params: {
                clientId,
                clientName: name,
                ...(planPanelId ? { panelId: planPanelId } : {}),
              },
            })
          }
        >
          <Text style={styles.planBtnText}>Build Supplement Plan</Text>
        </TouchableOpacity>
      </AnimatedEntrance>

      {productOrders.length > 0 ? (
        <AnimatedEntrance delay={102}>
          <Card style={styles.ordersCard}>
            <Text style={styles.ordersCardTitle}>Supplement orders</Text>
            <Text style={styles.ordersCardSub}>
              Recorded when your client checks out from IMULAB. Subscription changes happen on the store site.
            </Text>
            {productOrders.slice(0, 10).map((order) => (
              <View key={order.id} style={styles.orderRow}>
                <Text style={styles.orderLineTitle}>
                  {order.mode === "subscription" ? "Subscribe & save" : "One-off"} · {formatGbp(order.total)}
                </Text>
                <Text style={styles.orderLineMeta}>
                  {new Date(order.createdAt).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}{" "}
                  · Order {order.id}
                </Text>
                <Text style={styles.orderLineProducts} numberOfLines={2}>
                  {order.items
                    .map((line) => {
                      const p = productLookup.get(line.productId);
                      return p ? `${p.brand} ${p.name}` : line.productId;
                    })
                    .join(" · ")}
                </Text>
              </View>
            ))}
          </Card>
        </AnimatedEntrance>
      ) : null}

      {panels.length === 0 ? (
        <AnimatedEntrance delay={120}>
          <Card>
            <Text style={styles.emptyTitle}>No blood tests available</Text>
            <Text style={styles.emptySubtitle}>
              This client has not ordered a blood test yet or is not linked to your account.
            </Text>
          </Card>
        </AnimatedEntrance>
      ) : selectedPanel ? (
        <>
          <AnimatedEntrance delay={120}>
            <Card variant="elevated" style={styles.detailCard}>
              <TouchableOpacity
                style={styles.detailBack}
                onPress={() => setSelectedPanel(null)}
                activeOpacity={0.85}
              >
                <Text style={styles.detailBackText}>All blood tests</Text>
              </TouchableOpacity>
              <Text style={styles.panelTitle}>{selectedPanel.name}</Text>
              <Text style={styles.panelDate}>{formatDisplayDate(selectedPanel.date)}</Text>
              <View style={styles.scoreRow}>
                <HealthScoreBadge
                  score={computeHealthScore(selectedPanel.markers)}
                  size="md"
                />
              </View>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={138}>
            <Card style={styles.latestContextCard}>
              <Text style={styles.sectionLabel}>Latest Results Context</Text>
              <Text style={styles.contextSubline}>
                {selectedPanel.name} · {formatDisplayDate(selectedPanel.date)}
              </Text>
              <EditorialPillTabs
                kicker="Markers"
                style={{ marginTop: theme.spacing.sm }}
                value={markerFilter}
                onChange={setMarkerFilter}
                tabs={[
                  { value: "all", label: `All · ${selectedPanel.markers.length}` },
                  { value: "optimal", label: `Optimal · ${optimalCount}` },
                  { value: "needs_review", label: `Review · ${needsReviewCount}` },
                ]}
              />
            </Card>
          </AnimatedEntrance>

          {selectedMarker ? (
            <>
              <AnimatedEntrance delay={150}>
                <Card style={styles.markerDetailCard}>
                  <TouchableOpacity
                    style={styles.detailBack}
                    onPress={() => {
                      setSelectedMarkerId(null);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.detailBackText}>
                      {markerFilter === "all" ? `Back to ${selectedSystem}` : "Back to Marker List"}
                    </Text>
                  </TouchableOpacity>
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
                      <Text style={styles.statusText}>
                        {markerStatusMeta(selectedMarker.status).label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.markerValue}>
                    {formatMarkerValue(selectedMarker)}{" "}
                    <Text style={styles.markerUnit}>{selectedMarker.unit}</Text>
                  </Text>
                  {selectedMarker.referenceRange ? (
                    <Text style={styles.markerRange}>
                      Reference: {selectedMarker.referenceRange}
                    </Text>
                  ) : null}
                  {selectedMarker.optimalRange ? (
                    <Text style={styles.markerRange}>
                      Optimal: {selectedMarker.optimalRange}
                    </Text>
                  ) : null}
                  <Text style={styles.markerMeaning}>{markerMeaning(selectedMarker)}</Text>
                </Card>
              </AnimatedEntrance>

              <AnimatedEntrance delay={180}>
                <Card style={styles.trendCard}>
                  <Text style={styles.sectionLabel}>Trend Over Retests</Text>
                  {markerTrendData.length >= 2 ? (
                    <TrendChart
                      data={markerTrendData}
                      markerName={selectedMarker.name}
                      unit={selectedMarker.unit}
                    />
                  ) : (
                    <Text style={styles.trendHint}>
                      Baseline only. Trend data appears after additional completed blood tests.
                    </Text>
                  )}
                  {markerTrendData.length ? (
                    <View style={styles.trendDataRow}>
                      {markerTrendData.map((point) => (
                        <View
                          key={`${selectedMarker.id}-${point.date}`}
                          style={styles.trendPointPill}
                        >
                          <Text style={styles.trendPointDate}>{formatShortDate(point.date)}</Text>
                          <Text style={styles.trendPointValue}>
                            {point.value.toFixed(2)} {selectedMarker.unit}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Card>
              </AnimatedEntrance>
            </>
          ) : (
            <>
              {markerFilter === "all" ? (
                <AnimatedEntrance delay={150}>
                  <Card style={styles.systemCard}>
                    <Text style={styles.sectionLabel}>Systems</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.systemTabs}
                    >
                      {systemGroups.map((group) => {
                        const active = group.system === selectedSystem;
                        return (
                          <TouchableOpacity
                            key={group.system}
                            style={[styles.systemTab, active && styles.systemTabActive]}
                            onPress={() => setSelectedSystem(group.system)}
                            activeOpacity={0.85}
                          >
                            <Text style={[styles.systemTabText, active && styles.systemTabTextActive]}>
                              {group.system}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </Card>
                </AnimatedEntrance>
              ) : null}

              <AnimatedEntrance delay={180}>
                <Card style={styles.markerListCard}>
                  <Text style={styles.sectionLabel}>
                    {markerFilter === "all"
                      ? selectedSystem
                      : markerFilter === "optimal"
                        ? "Optimal Markers"
                        : "Markers Needing Review"}
                  </Text>
                  <Text style={styles.systemHint}>
                    {markerFilter === "all"
                      ? "Tap a biomarker to view interpretation and trend progression."
                      : "Filtered by latest results context. Tap any marker for detail."}
                  </Text>
                  {markersForList.length === 0 ? (
                    <Text style={styles.emptyFilterText}>No markers found for this filter.</Text>
                  ) : (
                    markersForList.map((marker) => {
                      const statusMeta = markerStatusMeta(marker.status);
                      return (
                        <PressableScale
                          key={marker.id}
                          onPress={() => setSelectedMarkerId(marker.id)}
                          containerStyle={[
                            styles.markerListItem,
                            {
                              borderColor: statusMeta.borderColor,
                              backgroundColor: statusMeta.backgroundColor,
                            },
                          ]}
                        >
                          <View style={styles.markerListTopRow}>
                            <Text style={styles.markerListName}>{marker.name}</Text>
                            <View style={styles.markerListStatusRow}>
                              <View
                                style={[styles.statusDot, { backgroundColor: statusMeta.dotColor }]}
                              />
                              <Text style={styles.markerListStatusLabel}>{statusMeta.label}</Text>
                            </View>
                          </View>
                          <Text style={styles.markerQuickValue}>
                            {formatMarkerValue(marker)} {marker.unit}
                          </Text>
                          {marker.referenceRange ? (
                            <Text style={styles.markerQuickRef}>
                              Reference: {marker.referenceRange}
                            </Text>
                          ) : null}
                        </PressableScale>
                      );
                    })
                  )}
                </Card>
              </AnimatedEntrance>
            </>
          )}
        </>
      ) : (
        panels
          .slice()
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((panel, index) => (
            <AnimatedEntrance key={panel.id} delay={120 + index * 65}>
              <PressableScale onPress={() => setSelectedPanel(panel)}>
                <Card style={styles.card}>
                  <View style={styles.cardRow}>
                    <View>
                      <Text style={styles.panelName}>{panel.name}</Text>
                      <Text style={styles.panelDateSmall}>{formatDisplayDate(panel.date)}</Text>
                    </View>
                    <HealthScoreBadge score={computeHealthScore(panel.markers)} size="sm" />
                  </View>
                </Card>
              </PressableScale>
            </AnimatedEntrance>
          ))
      )}

      <Modal
        visible={privacyGateVisible}
        transparent
        animationType="fade"
        onRequestClose={() => undefined}
      >
        <View style={styles.privacyGateBackdrop}>
          <View style={styles.privacyGateCard}>
            <Text style={styles.privacyGateTitle}>Privacy Notice</Text>
            <Text style={styles.privacyGateBody}>
              These client health results include special-category personal data. Before proceeding,
              you must confirm you have read and understood your privacy and confidentiality obligations.
            </Text>
            <TouchableOpacity
              style={styles.privacyGatePolicyLinkWrap}
              onPress={() => router.push(IN_APP_PRIVACY_POLICY_PATH as never)}
              activeOpacity={0.85}
            >
              <Text style={styles.privacyGatePolicyLink}>View full Privacy Policy</Text>
              <Text style={styles.privacyGatePolicyHint}>Opens in-app, use Back to return here.</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.privacyGateCheckboxRow}
              onPress={() => setPrivacyGateChecked((prev) => !prev)}
              activeOpacity={0.85}
            >
              <View style={[styles.privacyGateCheckbox, privacyGateChecked && styles.privacyGateCheckboxChecked]}>
                <Text style={styles.privacyGateCheckboxTick}>{privacyGateChecked ? "✓" : ""}</Text>
              </View>
              <Text style={styles.privacyGateCheckboxLabel}>
                I have read and understood this privacy notice.
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.privacyGateConfirmBtn, !privacyGateChecked && styles.privacyGateConfirmBtnDisabled]}
              onPress={acknowledgePrivacyGate}
              disabled={!privacyGateChecked}
              activeOpacity={0.85}
            >
              <Text style={styles.privacyGateConfirmBtnText}>Confirm and Continue</Text>
            </TouchableOpacity>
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
  loadingHeader: {
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.xl,
  },
  backBtn: {
    marginTop: theme.spacing.sm,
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
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
  },
  auditCard: {
    marginBottom: theme.spacing.lg,
  },
  auditHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.sm,
  },
  auditTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  auditBadge: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.42)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    paddingVertical: 4,
    paddingHorizontal: theme.spacing.sm,
  },
  auditBadgeText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  planBtn: {
    marginTop: theme.spacing.sm,
    alignSelf: "flex-start",
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
  },
  planBtnText: {
    color: theme.colors.background,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  emptySubtitle: {
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSize.sm,
  },
  card: {
    marginBottom: theme.spacing.md,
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
  panelDateSmall: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  detailCard: {
    marginBottom: theme.spacing.lg,
  },
  latestContextCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  contextSubline: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  markerDetailCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  detailBack: {
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.chip,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.md,
  },
  detailBackText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  panelTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  panelDate: {
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSize.sm,
  },
  sectionLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  systemCard: {
    marginBottom: theme.spacing.md,
  },
  markerListCard: {
    marginBottom: theme.spacing.lg,
  },
  systemTabs: {
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
  },
  systemTab: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
  },
  systemTabActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
  },
  systemTabText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  systemTabTextActive: {
    color: theme.colors.text,
  },
  systemHint: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
    lineHeight: 20,
  },
  markerListItem: {
    marginBottom: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    padding: theme.spacing.md,
  },
  markerListTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  markerListName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    flex: 1,
    fontFamily: theme.fonts.body,
  },
  markerListStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  markerListStatusLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  markerQuickValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.mono,
  },
  markerQuickRef: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  emptyFilterText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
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
    flex: 1,
    fontFamily: theme.fonts.body,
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
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  markerValue: {
    color: theme.colors.text,
    fontSize: 34,
    fontWeight: "800",
    marginTop: theme.spacing.md,
    fontFamily: theme.fonts.mono,
  },
  markerUnit: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
  markerRange: {
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  markerMeaning: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
    marginTop: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  trendCard: {
    marginBottom: theme.spacing.lg,
  },
  trendHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  trendTag: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentMuted,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
  },
  trendTagText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  trendHint: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  trendDataRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  trendPointPill: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.sm,
    minWidth: 90,
  },
  trendPointDate: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: 4,
    fontFamily: theme.fonts.body,
  },
  trendPointValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.mono,
  },
  scoreRow: {
    alignItems: "flex-start",
  },
  ordersCard: {
    marginBottom: theme.spacing.md,
  },
  ordersCardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  ordersCardSub: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  orderRow: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  orderLineTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  orderLineMeta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  orderLineProducts: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 6,
    lineHeight: 17,
    fontFamily: theme.fonts.body,
  },
  privacyGateBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlayStrong,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  privacyGateCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.lg,
  },
  privacyGateTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.sm,
  },
  privacyGateBody: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    fontFamily: theme.fonts.body,
  },
  privacyGatePolicyLinkWrap: {
    marginTop: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  privacyGatePolicyLink: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    textDecorationLine: "underline",
    fontFamily: theme.fonts.body,
  },
  privacyGatePolicyHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 6,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  privacyGateCheckboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  privacyGateCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  privacyGateCheckboxChecked: {
    borderColor: theme.colors.success,
    backgroundColor: "rgba(74, 222, 128, 0.2)",
  },
  privacyGateCheckboxTick: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  privacyGateCheckboxLabel: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  privacyGateConfirmBtn: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  privacyGateConfirmBtnDisabled: {
    opacity: 0.45,
  },
  privacyGateConfirmBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
});
