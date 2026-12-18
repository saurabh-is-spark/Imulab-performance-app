import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../../components/AnimatedEntrance";
import { Card } from "../../../../components/Card";
import { PressableScale } from "../../../../components/PressableScale";
import { ProductImage } from "../../../../components/ProductImage";
import { ScreenScaffold } from "../../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../../components/SkeletonBlock";
import { WellnessDisclaimer } from "../../../../components/WellnessDisclaimer";
import { formatProductPriceGbp } from "../../../../lib/currency";
import { PARTNER_PLAN_WELLNESS_COPY } from "../../../../lib/imulabPulse";
import { IMULAB_RETEST_CATALOG } from "../../../../lib/testCatalog";
import { theme } from "../../../../lib/theme";
import type { CarePlan, Panel, Product, RecommendationTiming, StackItem, TestRecommendation } from "../../../../lib/types";
import {
  createAutoCarePlanDraft,
  getCarePlansForPartnerClient,
  getPanelForPartnerById,
  getProductsCatalog,
  updatePartnerCarePlanDraft,
} from "../../../../services/api";

const REMINDER_OFFSETS = [14, 10, 7, 3, 1] as const;
const PRODUCT_IMAGE_FALLBACK =
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/67546043ecaebd616f6df819_team.png";

type SelectedRetest = {
  id: string;
  catalogId: string;
  name: string;
  summary: string;
  purchaseUrl: string;
  date: string;
};

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((version) => version.id === plan.activeVersionId) ?? plan.versions[0];
}

function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(dateIso: string, days: number): string {
  const date = parseDateInput(dateIso) ?? new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString("en-GB");
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isPastDate(dateIso: string): boolean {
  const parsed = parseDateInput(dateIso);
  if (!parsed) return false;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return parsed.getTime() < todayStart.getTime();
}

function buildReminderPreview(scheduledFor: string): string {
  const base = parseDateInput(scheduledFor);
  if (!base) return "";
  const points = REMINDER_OFFSETS.map((offset) => {
    const reminder = new Date(base);
    reminder.setUTCDate(reminder.getUTCDate() - offset);
    return reminder.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  });
  return points.join(" • ");
}

function formatTiming(timing: RecommendationTiming): string {
  if (timing === "immediate") return "Now";
  return `In ${timing.replace("d", " days")}`;
}

function nextTiming(current: RecommendationTiming): RecommendationTiming {
  const order: RecommendationTiming[] = ["immediate", "30d", "60d", "90d"];
  const index = order.indexOf(current);
  if (index === -1) return "immediate";
  return order[(index + 1) % order.length];
}

function parseRetestCatalogId(test: TestRecommendation): string | null {
  if (test.id.startsWith("retest-")) {
    return test.id.replace("retest-", "") || null;
  }

  const matched = IMULAB_RETEST_CATALOG.find(
    (item) => item.name.toLowerCase() === test.name.toLowerCase()
  );
  return matched?.id ?? null;
}

export default function PlanReviewScreen() {
  const { clientId, clientName, panelId, planId } = useLocalSearchParams<{
    clientId: string;
    clientName?: string;
    panelId?: string;
    planId?: string;
  }>();

  const { user } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [plan, setPlan] = useState<CarePlan | null>(null);
  const [panelContext, setPanelContext] = useState<Panel | null>(null);
  const [catalog, setCatalog] = useState<Product[]>([]);

  const [stackItems, setStackItems] = useState<StackItem[]>([]);
  const [testRecommendations, setTestRecommendations] = useState<TestRecommendation[]>([]);
  const [selectedRetests, setSelectedRetests] = useState<SelectedRetest[]>([]);
  const [testSearch, setTestSearch] = useState("");
  const [isEditingPlan, setIsEditingPlan] = useState(true);

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "partner" || !clientId) {
        setLoading(false);
        return;
      }

      try {
        const [products, existingPlans] = await Promise.all([
          getProductsCatalog(),
          getCarePlansForPartnerClient(user.id, clientId),
        ]);

        const selectedPlan =
          (planId ? existingPlans.find((entry) => entry.id === planId) : undefined) ??
          existingPlans.find((entry) =>
            ["draft", "client_countered", "partner_updated", "sent"].includes(entry.status)
          ) ??
          (await createAutoCarePlanDraft(user.id, clientId, panelId));

        const latestPanel = selectedPlan.panelId
          ? await getPanelForPartnerById(selectedPlan.panelId, user.id)
          : null;
        const active = getActiveVersion(selectedPlan);

        const existingRetests = active.testRecommendations.filter((entry) => Boolean(entry.scheduledFor));
        const nextSelectedRetests: SelectedRetest[] = existingRetests.map((entry, index) => {
          const catalogId = parseRetestCatalogId(entry) ?? `custom-${index + 1}`;
          const catalogItem = IMULAB_RETEST_CATALOG.find((item) => item.id === catalogId);
          return {
            id: `${catalogId}-${index + 1}`,
            catalogId,
            name: entry.name,
            summary: catalogItem?.summary ?? entry.reason,
            purchaseUrl: entry.purchaseUrl ?? "https://www.imulab.co",
            date: entry.scheduledFor ?? "",
          };
        });

        if (nextSelectedRetests.length === 0 && latestPanel) {
          nextSelectedRetests.push({
            id: `latest-${latestPanel.id}`,
            catalogId: `latest-${latestPanel.id}`,
            name: latestPanel.name,
            summary: "Most recent client panel selected for retest.",
            purchaseUrl: "https://www.imulab.co",
            date: addDays(latestPanel.date, 60),
          });
        }

        setPlan(selectedPlan);
        setPanelContext(latestPanel);
        setCatalog(products);
        setStackItems(active.stackItems);
        setTestRecommendations(active.testRecommendations);
        setSelectedRetests(nextSelectedRetests);
      } catch (error) {
        Alert.alert(
          "Unable to load",
          error instanceof Error ? error.message : "Could not open plan review."
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [clientId, panelId, planId, user]);

  const productLookup = useMemo(
    () => new Map(catalog.map((product) => [product.id, product])),
    [catalog]
  );

  const filteredRetestCatalog = useMemo(() => {
    const query = testSearch.trim().toLowerCase();
    if (!query) return IMULAB_RETEST_CATALOG;
    return IMULAB_RETEST_CATALOG.filter(
      (item) =>
        item.name.toLowerCase().includes(query) || item.summary.toLowerCase().includes(query)
    );
  }, [testSearch]);

  const selectedRetestIds = useMemo(
    () => new Set(selectedRetests.map((item) => item.catalogId)),
    [selectedRetests]
  );

  const latestRetestOption = useMemo(() => {
    if (!panelContext) return null;
    return {
      id: `latest-${panelContext.id}`,
      catalogId: `latest-${panelContext.id}`,
      name: panelContext.name,
      summary: "Most recent client panel selected for retest.",
      purchaseUrl: "https://www.imulab.co",
      date: addDays(panelContext.date, 60),
    } as SelectedRetest;
  }, [panelContext]);

  function toggleProduct(product: Product) {
    if (!isEditingPlan) return;

    setStackItems((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.filter((item) => item.productId !== product.id);
      }

      return [
        ...prev,
        {
          id: `stack-${Date.now()}-${product.id}`,
          productId: product.id,
          quantity: 1,
          frequency: "Daily",
          reason: "Support based on current blood-marker context and performance focus.",
          timing: "immediate",
        },
      ];
    });
  }

  function changeQuantity(productId: string, delta: number) {
    if (!isEditingPlan) return;

    setStackItems((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        return { ...item, quantity: Math.max(1, item.quantity + delta) };
      })
    );
  }

  function cycleTiming(productId: string) {
    if (!isEditingPlan) return;

    setStackItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, timing: nextTiming(item.timing) } : item
      )
    );
  }

  function updateReason(itemId: string, reason: string) {
    if (!isEditingPlan) return;
    setStackItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, reason } : item))
    );
  }

  function addCatalogRetest(item: (typeof IMULAB_RETEST_CATALOG)[number]) {
    if (!isEditingPlan) return;
    if (selectedRetestIds.has(item.id)) return;

    setSelectedRetests((prev) => [
      ...prev,
      {
        id: `${item.id}-${Date.now()}`,
        catalogId: item.id,
        name: item.name,
        summary: item.summary,
        purchaseUrl: item.purchaseUrl,
        date: panelContext ? addDays(panelContext.date, 60) : "",
      },
    ]);
  }

  function toggleLatestRetest() {
    if (!isEditingPlan || !latestRetestOption) return;

    setSelectedRetests((prev) => {
      const exists = prev.some((entry) => entry.catalogId === latestRetestOption.catalogId);
      if (exists) {
        return prev.filter((entry) => entry.catalogId !== latestRetestOption.catalogId);
      }
      return [...prev, latestRetestOption];
    });
  }

  function updateRetestDate(id: string, value: string) {
    if (!isEditingPlan) return;
    setSelectedRetests((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, date: value } : entry))
    );
  }

  function removeRetest(id: string) {
    if (!isEditingPlan) return;
    setSelectedRetests((prev) => prev.filter((entry) => entry.id !== id));
  }

  async function openRetestPurchaseUrl(url: string) {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      Alert.alert("Link unavailable", "Unable to open this link on your device.");
      return;
    }
    await Linking.openURL(url);
  }

  async function handleConfirmPlanAndReturn() {
    if (!plan || !user || user.role !== "partner") return;

    const retestsRequired = Boolean(panelContext);

    if (retestsRequired && selectedRetests.length === 0) {
      Alert.alert("Retest required", "Add at least one retest before confirming.");
      return;
    }

    for (const retest of selectedRetests) {
      if (!parseDateInput(retest.date.trim())) {
        Alert.alert("Invalid date", `Add valid YYYY-MM-DD date for ${retest.name}.`);
        return;
      }
      if (isPastDate(retest.date.trim())) {
        Alert.alert("Date in the past", `Choose today or a future date for ${retest.name}.`);
        return;
      }
    }

    const retestRecommendations: TestRecommendation[] =
      selectedRetests.length > 0
        ? selectedRetests.map((retest, index) => {
            const parsed = parseDateInput(retest.date.trim()) as Date;
            return {
              id: `retest-${retest.catalogId}-${index + 1}`,
              name: retest.name,
              reason: `Scheduled for ${formatDisplayDate(parsed)}. Reminder sequence active (${REMINDER_OFFSETS.join(", ")} days before).`,
              timing: "immediate",
              scheduledFor: retest.date.trim(),
              purchaseUrl: retest.purchaseUrl,
              reminderOffsetsDays: [...REMINDER_OFFSETS],
              remindersDisabled: false,
            };
          })
        : [];

    const nonRetestEntries = testRecommendations.filter((entry) => !entry.scheduledFor);
    const nextTests = [...nonRetestEntries, ...retestRecommendations];

    setSaving(true);
    try {
      const updated = await updatePartnerCarePlanDraft(plan.id, user.id, {
        stackItems,
        testRecommendations: nextTests,
        recommendationsConfirmedAt: new Date().toISOString(),
      });

      setPlan(updated);
      router.replace({
        pathname: "/(protected)/(partner)/clients/recommend-plan",
        params: {
          clientId,
          clientName: clientName ?? `Client ${clientId}`,
          refreshAt: Date.now().toString(),
          ...(updated.panelId ? { panelId: updated.panelId } : {}),
        },
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <ScreenScaffold scroll contentContainerStyle={styles.content}>
        <View style={styles.loadingWrap}>
          <SkeletonBlock width={190} height={24} style={{ marginBottom: 10 }} />
          <SkeletonBlock width="70%" height={13} />
        </View>
        <Card style={styles.sectionCard}>
          <SkeletonBlock width="46%" height={14} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="100%" height={56} radius={12} />
        </Card>
      </ScreenScaffold>
    );
  }

  if (!plan) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.errorText}>Unable to open plan review.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance delay={20}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{clientName ?? `Client ${clientId}`}</Text>
        <Text style={styles.subtitle}>
          {panelContext ? "Recommend Supplements & Retest" : "Recommend Supplements & Programme"}
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={42}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Recommended Supplements and Rationale</Text>
          <Text style={styles.sectionBody}>
            Evidence-led supplement targets generated from marker context. Edit products and reasoning before confirm.
          </Text>

          <PressableScale
            onPress={() => setIsEditingPlan((prev) => !prev)}
            containerStyle={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>{isEditingPlan ? "Editing Enabled" : "Edit Plan"}</Text>
          </PressableScale>

          {stackItems.length === 0 ? (
            <Text style={styles.emptyText}>No supplements selected yet.</Text>
          ) : (
            stackItems.map((item) => {
              const product = productLookup.get(item.productId);
              return (
                <View key={item.id} style={styles.planRow}>
                  <Text style={styles.rowTitle}>{product?.name ?? item.productId}</Text>
                  <Text style={styles.rowSubtitle}>
                    {item.quantity} serving{item.quantity > 1 ? "s" : ""} · {formatTiming(item.timing)}
                  </Text>
                  <TextInput
                    value={item.reason}
                    onChangeText={(value) => updateReason(item.id, value)}
                    editable={isEditingPlan}
                    style={styles.reasonInput}
                    placeholder="Reasoning for this supplement"
                    placeholderTextColor={theme.colors.textMuted}
                  />
                </View>
              );
            })
          )}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={65}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Product Recommendations</Text>
          <Text style={styles.sectionBody}>Adjust products and quantities, then confirm.</Text>

          {catalog.map((product) => {
            const selected = stackItems.find((item) => item.productId === product.id);
            return (
              <View
                key={product.id}
                style={[styles.productRow, selected ? styles.productRowSelected : null]}
              >
                <ProductImage
                  imageUrl={product.imageUrl}
                  fallbackImageUrl={PRODUCT_IMAGE_FALLBACK}
                  label={`${product.brand} ${product.name}`}
                  style={styles.productImage}
                />

                <Text style={styles.rowTitle}>
                  {product.brand} {product.name}
                </Text>
                <Text style={styles.rowSubtitle}>{product.description}</Text>
                <Text style={styles.priceText}>{formatProductPriceGbp(product)}</Text>

                {selected ? (
                  <View style={styles.controlsRow}>
                    <View style={styles.qtyControl}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => changeQuantity(product.id, -1)}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.stepBtnText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.qtyText}>{selected.quantity}</Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => changeQuantity(product.id, 1)}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.stepBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      style={styles.pillBtn}
                      onPress={() => cycleTiming(product.id)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.pillBtnText}>{formatTiming(selected.timing)}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.pillBtnDanger}
                      onPress={() => toggleProduct(product)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.pillBtnDangerText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <PressableScale onPress={() => toggleProduct(product)} containerStyle={styles.primaryBtnAlt}>
                    <Text style={styles.primaryBtnAltText}>Add Product</Text>
                  </PressableScale>
                )}
              </View>
            );
          })}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={88}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Retest Planner</Text>
          <Text style={styles.sectionBody}>
            {panelContext
              ? "Add one or more tests and set the date for each retest."
              : "Retests are optional when no blood panel is linked. Add tests from the catalog if you want follow-up labs, or confirm with supplements only."}
          </Text>

          {latestRetestOption ? (
            <TouchableOpacity
              style={[
                styles.latestOption,
                selectedRetestIds.has(latestRetestOption.catalogId) && styles.latestOptionActive,
              ]}
              onPress={toggleLatestRetest}
              activeOpacity={0.85}
            >
              <Text style={styles.latestOptionTitle}>Most Recent Test</Text>
              <Text style={styles.latestOptionName}>{latestRetestOption.name}</Text>
              <Text style={styles.latestOptionBody}>{latestRetestOption.summary}</Text>
            </TouchableOpacity>
          ) : null}

          <TextInput
            value={testSearch}
            onChangeText={setTestSearch}
            placeholder="Search IMULAB tests"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
          />

          <View style={styles.testResultWrap}>
            {filteredRetestCatalog.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.testResult}
                onPress={() => addCatalogRetest(item)}
                activeOpacity={0.85}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.testResultTitle}>{item.name}</Text>
                  <Text style={styles.testResultBody}>{item.summary}</Text>
                </View>
                <Text style={selectedRetestIds.has(item.id) ? styles.addedText : styles.addText}>
                  {selectedRetestIds.has(item.id) ? "Added" : "Add"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {selectedRetests.length ? (
            <View style={styles.selectedRetestWrap}>
              <Text style={styles.selectedRetestTitle}>Selected Retests</Text>
              {selectedRetests.map((entry) => (
                <View key={entry.id} style={styles.selectedRetestRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{entry.name}</Text>
                    <Text style={styles.rowSubtitle}>{entry.summary}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.pillBtn}
                    onPress={() => openRetestPurchaseUrl(entry.purchaseUrl)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pillBtnText}>Open Link</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pillBtnDanger}
                    onPress={() => removeRetest(entry.id)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pillBtnDangerText}>Remove</Text>
                  </TouchableOpacity>
                  <TextInput
                    value={entry.date}
                    onChangeText={(value) => updateRetestDate(entry.id, value)}
                    editable={isEditingPlan}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.colors.textMuted}
                    style={styles.retestDateInput}
                  />
                  <Text style={styles.reminderPreviewLabel}>Reminder dates ({REMINDER_OFFSETS.join(", ")} days before):</Text>
                  <Text style={styles.reminderPreviewValue}>
                    {buildReminderPreview(entry.date.trim()) || "Set a valid YYYY-MM-DD date to preview reminders."}
                  </Text>
                  <TouchableOpacity
                    style={styles.retestQuickDateBtn}
                    onPress={() => {
                      const defaultDate =
                        panelContext?.date && parseDateInput(panelContext.date)
                          ? addDays(panelContext.date, 60)
                          : toIsoDate(new Date(Date.now() + 1000 * 60 * 60 * 24 * 60));
                      updateRetestDate(entry.id, defaultDate);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.retestQuickDateBtnText}>Auto-set +60 days</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.pendingText}>
              {panelContext
                ? "Add at least one retest test before confirmation."
                : "No retests selected, you can still confirm a wellness-only plan (supplements & programme)."}
            </Text>
          )}

          <TouchableOpacity
            style={styles.alertsLinkBtn}
            onPress={() => router.push("/(protected)/(partner)/retest-alerts")}
            activeOpacity={0.85}
          >
            <Text style={styles.alertsLinkBtnText}>Open Retest Alerts</Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={110}>
        <Card style={styles.sectionCard}>
          <Text style={styles.confirmLead}>
            {panelContext
              ? "Confirm only when supplements and retest timing are appropriate for wellness support, not diagnosis or treatment."
              : "Confirm when supplements and programme details are appropriate for wellness support, not diagnosis or treatment."}
          </Text>
          <WellnessDisclaimer message={PARTNER_PLAN_WELLNESS_COPY} style={{ marginBottom: theme.spacing.md }} />
          <PressableScale
            onPress={handleConfirmPlanAndReturn}
            disabled={saving}
            containerStyle={[styles.primaryBtn, saving && styles.disabledBtn]}
          >
            <Text style={styles.primaryBtnText}>
              {saving ? "Confirming..." : "Confirm Plan and Return"}
            </Text>
          </PressableScale>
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
    paddingHorizontal: theme.spacing.lg,
  },
  loadingWrap: {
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
  confirmLead: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.sm,
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  planRow: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
    marginBottom: theme.spacing.sm,
  },
  rowTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  rowSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: 2,
  },
  reasonInput: {
    marginTop: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    color: theme.colors.text,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
    fontSize: theme.fontSize.xs,
  },
  productRow: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  productRowSelected: {
    borderColor: "rgba(34, 197, 94, 0.45)",
    backgroundColor: "rgba(34, 197, 94, 0.1)",
  },
  productImage: {
    width: "100%",
    height: 150,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
  },
  priceText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    marginTop: theme.spacing.xs,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    flexWrap: "wrap",
  },
  qtyControl: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 10,
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(243,243,243,0.12)",
  },
  stepBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  qtyText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    minWidth: 16,
    textAlign: "center",
  },
  pillBtn: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pillBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  pillBtnDanger: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.45)",
    backgroundColor: "rgba(239, 68, 68, 0.18)",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pillBtnDangerText: {
    color: "#FFB4B4",
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  primaryBtnAlt: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    marginTop: theme.spacing.sm,
  },
  primaryBtnAltText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  latestOption: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  latestOptionActive: {
    borderColor: "rgba(34, 197, 94, 0.55)",
    backgroundColor: "rgba(34, 197, 94, 0.15)",
  },
  latestOptionTitle: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
  },
  latestOptionName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    marginTop: 2,
  },
  latestOptionBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  input: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
  },
  testResultWrap: {
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  testResult: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  testResultTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  testResultBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    lineHeight: 18,
  },
  addText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  addedText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
  },
  selectedRetestWrap: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  selectedRetestTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  selectedRetestRow: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: "rgba(12, 12, 12, 0.58)",
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  retestDateInput: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    color: theme.colors.text,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    fontSize: theme.fontSize.xs,
  },
  reminderPreviewLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  reminderPreviewValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  retestQuickDateBtn: {
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  retestQuickDateBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  alertsLinkBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    marginTop: theme.spacing.sm,
  },
  alertsLinkBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  primaryBtn: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.sm,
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
    paddingVertical: 9,
    marginBottom: theme.spacing.sm,
  },
  secondaryBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  disabledBtn: {
    opacity: 0.5,
  },
  pendingText: {
    color: theme.colors.warning,
    marginTop: theme.spacing.sm,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
});
