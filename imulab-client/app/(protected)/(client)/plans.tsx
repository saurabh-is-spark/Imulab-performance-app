import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { CinematicHero } from "../../../components/CinematicHero";
import { FlowStepper, type FlowStep } from "../../../components/FlowStepper";
import { PressableScale } from "../../../components/PressableScale";
import { ProductImage } from "../../../components/ProductImage";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { convertToGbp, formatGbp } from "../../../lib/currency";
import { IMULAB_PULSE_DISCLAIMER } from "../../../lib/imulabPulse";
import { openExternalCheckout } from "../../../lib/openExternalCheckout";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { CarePlan, Product, ProductOrder, StackItem } from "../../../lib/types";
import {
  getCarePlansForClient,
  getProductOrdersForClient,
  getProductsCatalog,
  purchaseCarePlanProducts,
  respondToCarePlan,
} from "../../../services/api";

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((entry) => entry.id === plan.activeVersionId) ?? plan.versions[0];
}

function getStage(status: CarePlan["status"]): number {
  if (status === "sent" || status === "partner_updated") return 0;
  if (status === "client_countered" || status === "rejected") return 1;
  if (status === "accepted") return 2;
  return 0;
}

export default function ClientCarePlansScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<CarePlan[]>([]);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [counterNotes, setCounterNotes] = useState("");
  const [counterItems, setCounterItems] = useState<StackItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [purchasing, setPurchasing] = useState<"one_time" | "subscription" | null>(null);
  const [editingCounter, setEditingCounter] = useState(false);
  const [productOrders, setProductOrders] = useState<ProductOrder[]>([]);

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "client") {
        setLoading(false);
        setProductOrders([]);
        return;
      }

      const [carePlanData, productData] = await Promise.all([
        getCarePlansForClient(user.id),
        getProductsCatalog(),
      ]);

      setPlans(carePlanData);
      setCatalog(productData);
      const latest = carePlanData[0];
      if (latest) {
        setCounterItems(getActiveVersion(latest).stackItems);
      }

      try {
        const orders = await getProductOrdersForClient(user.id);
        setProductOrders(orders);
      } catch {
        setProductOrders([]);
      }

      setLoading(false);
    }

    load();
  }, [user]);

  const latestPlan = plans[0] ?? null;

  useEffect(() => {
    if (latestPlan) {
      setCounterItems(getActiveVersion(latestPlan).stackItems);
      setEditingCounter(false);
    }
  }, [latestPlan]);

  const productLookup = useMemo(
    () => new Map(catalog.map((product) => [product.id, product])),
    [catalog]
  );

  const activeVersion = latestPlan ? getActiveVersion(latestPlan) : null;
  const stackTotal = useMemo(() => {
    if (!activeVersion) return 0;
    return activeVersion.stackItems.reduce((sum, item) => {
      const product = productLookup.get(item.productId);
      if (!product) return sum;
      return sum + convertToGbp(product.price, product.currency) * item.quantity;
    }, 0);
  }, [activeVersion, productLookup]);
  const subscriptionDiscount = useMemo(() => Number((stackTotal * 0.1).toFixed(2)), [stackTotal]);
  const subscriptionTotal = useMemo(
    () => Number((stackTotal - subscriptionDiscount).toFixed(2)),
    [stackTotal, subscriptionDiscount]
  );

  /** Subscribe-and-save only when every line item is subscription-eligible in catalog. */
  const stackSubscriptionEligible = useMemo(() => {
    if (!activeVersion?.stackItems.length) return false;
    return activeVersion.stackItems.every((item) => {
      const product = productLookup.get(item.productId);
      return product?.subscriptionEligible === true;
    });
  }, [activeVersion, productLookup]);

  const availableCounterProducts = useMemo(
    () =>
      catalog.filter(
        (product) => !counterItems.some((item) => item.productId === product.id)
      ),
    [catalog, counterItems]
  );

  async function refreshPlans() {
    if (!user || user.role !== "client") return;
    const refreshed = await getCarePlansForClient(user.id);
    setPlans(refreshed);
    try {
      const orders = await getProductOrdersForClient(user.id);
      setProductOrders(orders);
    } catch {
      /* keep existing orders list */
    }
  }

  function renderOrderHistory(delay: number) {
    if (productOrders.length === 0) return null;
    return (
      <AnimatedEntrance delay={delay}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Your supplement orders</Text>
          <Text style={styles.sectionBody}>
            Orders placed from IMULAB appear here. Change or cancel subscriptions on the IMULAB store website (not in
            this app).
          </Text>
          {productOrders.slice(0, 12).map((order) => (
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
                · {order.items.length} line{order.items.length === 1 ? "" : "s"}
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
    );
  }

  async function handleResponse(action: "accept" | "counter" | "reject") {
    if (!user || user.role !== "client" || !latestPlan) return;
    setSubmitting(true);
    try {
      const updated = await respondToCarePlan(latestPlan.id, user.id, {
        action,
        notes: counterNotes.trim() || undefined,
        stackItems: action === "counter" ? counterItems : undefined,
      });
      setPlans((prev) => [updated, ...prev.filter((item) => item.id !== updated.id)]);
      if (action === "counter") {
        setCounterNotes("");
        setEditingCounter(false);
      }
      Alert.alert(
        "Updated",
        action === "accept"
          ? "You accepted the care plan."
          : action === "reject"
            ? "You rejected this care plan."
            : "Counter proposal sent to your practitioner."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePurchase(mode: "one_time" | "subscription") {
    if (!user || user.role !== "client" || !latestPlan) return;
    if (mode === "subscription" && !stackSubscriptionEligible) {
      Alert.alert(
        "Subscription not available",
        "One or more supplements in this stack are not eligible for subscribe-and-save. Use one-off checkout or ask your practitioner to adjust the plan."
      );
      return;
    }
    setPurchasing(mode);
    try {
      const result = await purchaseCarePlanProducts(latestPlan.id, user.id, mode);
      const modeLabel = mode === "subscription" ? "Subscription (10% off)" : "One-time";
      const discountLine =
        result.discountAmount > 0
          ? `\nSubscription discount: -${formatGbp(result.discountAmount)} (${Math.round(
              result.discountRate * 100
            )}%)`
          : "";

      let checkoutOpened = false;
      if (result.checkoutUrl?.trim()) {
        try {
          await openExternalCheckout(result.checkoutUrl);
          checkoutOpened = true;
        } catch {
          Alert.alert(
            "Could not open checkout",
            "Your order was recorded, but the browser could not open. Try again from Plans or contact support."
          );
        }
      }

      const checkoutNote =
        result.checkoutUrl?.trim() && checkoutOpened
          ? "\n\nComplete payment in the browser. Subscriptions are managed on the store-return here when finished."
          : result.checkoutUrl?.trim() && !checkoutOpened
            ? "\n\nA checkout link was provided but could not be opened."
            : "";

      const summaryTitle =
        result.checkoutUrl?.trim() && checkoutOpened
          ? "Checkout"
          : result.checkoutUrl?.trim() && !checkoutOpened
            ? "Order recorded"
            : "Order confirmed";

      const orderRef = result.orderId ? `\nReference: ${result.orderId}` : "";

      Alert.alert(
        summaryTitle,
        `Subtotal: ${formatGbp(result.subtotal)}${discountLine}\nTotal: ${formatGbp(
          result.orderTotal
        )}\nMode: ${modeLabel}${checkoutNote}${orderRef}`
      );
      await refreshPlans();
    } catch (error) {
      Alert.alert(
        "Checkout failed",
        error instanceof Error ? error.message : "Something went wrong. Please try again."
      );
    } finally {
      setPurchasing(null);
    }
  }

  function toggleCounterProduct(productId: string) {
    setCounterItems((prev) => {
      const exists = prev.some((item) => item.productId === productId);
      if (exists) {
        return prev.filter((item) => item.productId !== productId);
      }
      const source = activeVersion?.stackItems.find((item) => item.productId === productId);
      if (source) {
        return [...prev, source];
      }
      return prev;
    });
  }

  function addCounterProduct(productId: string) {
    setCounterItems((prev) => {
      if (prev.some((item) => item.productId === productId)) return prev;
      return [
        ...prev,
        {
          id: `counter-${Date.now()}-${productId}`,
          productId,
          quantity: 1,
          frequency: "Daily",
          timing: "immediate",
          reason: "Client requested adding this supplement.",
        },
      ];
    });
  }

  if (loading) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
      >
        <View style={styles.loadingHeader}>
          <SkeletonBlock width={140} height={24} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="78%" height={12} />
        </View>
        <Card style={styles.sectionCard}>
          <SkeletonBlock width={160} height={15} style={{ marginBottom: 14 }} />
          <SkeletonBlock width="100%" height={44} radius={12} />
        </Card>
      </ScreenScaffold>
    );
  }

  if (!latestPlan || !activeVersion) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
      >
        <AnimatedEntrance>
          <CinematicHero
            imageUrl="https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/672914337010c3ffa4898cbf_Woman.webp"
            title="Your Personalised Supplement Plan"
            subtitle="To reach your wellness goals with practitioner guidance."
            height={190}
          />
        </AnimatedEntrance>

        <AnimatedEntrance delay={40}>
          <Text style={styles.title}>Supplement Plan</Text>
          <Text style={styles.subtitle}>
            Your practitioner will send personalised tests and supplement guidance here.
          </Text>
        </AnimatedEntrance>
        <Card>
          <Text style={styles.emptyTitle}>No supplement plan received yet</Text>
          <Text style={styles.emptySubtitle}>
            Once a plan is sent, you can review it, request edits, and order directly.
          </Text>
        </Card>
        {renderOrderHistory(88)}
      </ScreenScaffold>
    );
  }

  const canRespond = latestPlan.status === "sent" || latestPlan.status === "partner_updated";
  const awaitingPartner = latestPlan.status === "client_countered";
  const canPurchase = latestPlan.status === "accepted";
  const flowStage = getStage(latestPlan.status);

  const flowSteps: FlowStep[] = [
    {
      id: "review",
      label: "Review plan",
      state: flowStage > 0 ? "done" : "current",
    },
    {
      id: "decision",
      label: "Confirm decision",
      state: flowStage > 1 ? "done" : flowStage === 1 ? "current" : "upcoming",
    },
    {
      id: "checkout",
      label: "Checkout stack",
      state: flowStage === 2 ? "current" : "upcoming",
    },
  ];

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <AnimatedEntrance>
        <CinematicHero
          imageUrl="https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/675308fd5d9fbb2203efa3bc_hero-item-4.webp"
          title="From Insight To Action"
          subtitle="A cleaner flow to review, approve, and order your supplement recommendations."
          height={190}
        />
      </AnimatedEntrance>

      <AnimatedEntrance delay={40}>
        <Text style={styles.title}>Supplement Plan</Text>
        <Text style={styles.subtitle}>
          Status: <Text style={styles.statusText}>{latestPlan.status.replace("_", " ")}</Text>
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={55}>
        <FlowStepper steps={flowSteps} />
      </AnimatedEntrance>

      <AnimatedEntrance delay={70}>
        <Card style={styles.snapshotCard}>
          <View style={styles.snapshotRow}>
            <View style={styles.snapshotMetric}>
              <Text style={styles.snapshotLabel}>Tests</Text>
              <Text style={styles.snapshotValue}>{activeVersion.testRecommendations.length}</Text>
            </View>
            <View style={styles.snapshotMetric}>
              <Text style={styles.snapshotLabel}>Supplements</Text>
              <Text style={styles.snapshotValue}>{activeVersion.stackItems.length}</Text>
            </View>
            <View style={styles.snapshotMetric}>
              <Text style={styles.snapshotLabel}>Total</Text>
              <Text style={styles.snapshotValue}>{formatGbp(stackTotal)}</Text>
            </View>
          </View>
          <Text style={styles.snapshotHint}>
            {canPurchase
              ? "Ready to checkout. Subscription gives recurring delivery."
              : awaitingPartner
                ? "Your change request is with your practitioner."
                : "Review details first, then accept or request edits."}
          </Text>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={95}>
        <Card variant="elevated" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Recommended Tests</Text>
          {activeVersion.testRecommendations.map((test) => (
            <View key={test.id} style={styles.rowCard}>
              <Text style={styles.rowTitle}>{test.name}</Text>
              <Text style={styles.rowSubtitle}>{test.reason}</Text>
              <Text style={styles.rowTiming}>
                {test.timing === "immediate" ? "Now" : `In ${test.timing.replace("d", " days")}`}
              </Text>
            </View>
          ))}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={120}>
        <Card variant="elevated" style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Supplement Recommendations</Text>
          <Text style={styles.sectionBody}>
            Provider today: ESN. Your care-plan architecture supports additional supplement partners.
          </Text>
          <Text style={styles.disclaimerText}>{IMULAB_PULSE_DISCLAIMER}</Text>
          {activeVersion.stackItems.map((item) => {
            const product = productLookup.get(item.productId);
            const selectedForCounter = counterItems.some(
              (counterItem) => counterItem.productId === item.productId
            );
            const lineTotal = product
              ? convertToGbp(product.price, product.currency) * item.quantity
              : 0;

            return (
              <View key={item.id} style={styles.productRow}>
                <ProductImage
                  imageUrl={product?.imageUrl}
                  label={`${product?.brand ?? "Supplement"} ${product?.name ?? item.productId}`}
                  style={styles.productImage}
                />
                <Text style={styles.rowTitle}>
                  {product?.brand ?? "ESN"} {product?.name ?? item.productId}
                </Text>
                <Text style={styles.rowSubtitle}>{item.reason}</Text>
                <Text style={styles.rowMeta}>
                  Qty {item.quantity} · {item.frequency} · {item.timing === "immediate" ? "Now" : item.timing}
                </Text>
                <Text style={styles.rowPrice}>{formatGbp(lineTotal)}</Text>
                <Text style={styles.rowSource}>
                  {product?.livePriceSyncedAt
                    ? `Live sync ${new Date(product.livePriceSyncedAt).toLocaleTimeString()}`
                    : "Using fallback pricing"}
                </Text>
                {canRespond && editingCounter ? (
                  <TouchableOpacity
                    style={[styles.counterToggle, selectedForCounter && styles.counterToggleActive]}
                    onPress={() => toggleCounterProduct(item.productId)}
                  >
                    <Text
                      style={[
                        styles.counterToggleText,
                        selectedForCounter && styles.counterToggleTextActive,
                      ]}
                    >
                      {selectedForCounter ? "Included in your counter" : "Exclude from counter"}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })}
        </Card>
      </AnimatedEntrance>

      {canRespond ? (
        <AnimatedEntrance delay={165}>
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Decision</Text>
            <Text style={styles.sectionBody}>Primary action is to accept when everything looks right.</Text>
            <PressableScale
              onPress={() => handleResponse("accept")}
              disabled={submitting}
              containerStyle={[styles.primaryActionBtn, submitting && styles.disabledAction]}
            >
              <Text style={styles.primaryActionBtnText}>{submitting ? "Updating..." : "Accept Plan"}</Text>
            </PressableScale>

            <PressableScale
              onPress={() => setEditingCounter((prev) => !prev)}
              disabled={submitting}
              containerStyle={[styles.secondaryActionBtn, submitting && styles.disabledAction]}
            >
              <Text style={styles.secondaryActionBtnText}>
                {editingCounter ? "Hide Counter Request" : "Request Changes Instead"}
              </Text>
            </PressableScale>

            {editingCounter ? (
              <>
                <TextInput
                  value={counterNotes}
                  onChangeText={setCounterNotes}
                  multiline
                  style={styles.notesInput}
                  placeholder="Tell your practitioner exactly what to adjust..."
                  placeholderTextColor={theme.colors.textMuted}
                />
                <Text style={styles.counterAddTitle}>Add Other Supplements</Text>
                <Text style={styles.counterAddHint}>
                  Optional: request additional supplements outside the initial recommendation.
                </Text>
                <View style={styles.counterAddWrap}>
                  {availableCounterProducts.slice(0, 4).map((product) => (
                    <TouchableOpacity
                      key={`counter-add-${product.id}`}
                      style={styles.counterAddPill}
                      onPress={() => addCounterProduct(product.id)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.counterAddPillText}>
                        + {product.brand} {product.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <PressableScale
                  onPress={() => handleResponse("counter")}
                  disabled={submitting}
                  containerStyle={[styles.secondaryActionBtn, submitting && styles.disabledAction]}
                >
                  <Text style={styles.secondaryActionBtnText}>
                    {submitting ? "Updating..." : `Send Counter (${counterItems.length} items)`}
                  </Text>
                </PressableScale>
              </>
            ) : null}

            <TouchableOpacity
              onPress={() => handleResponse("reject")}
              disabled={submitting}
              style={styles.rejectAction}
            >
              <Text style={styles.rejectText}>{submitting ? "Updating..." : "Reject Plan"}</Text>
            </TouchableOpacity>
          </Card>
        </AnimatedEntrance>
      ) : null}

      {awaitingPartner ? (
        <AnimatedEntrance delay={190}>
          <Card style={styles.sectionCard}>
            <Text style={styles.infoTitle}>Counter sent</Text>
            <Text style={styles.infoText}>
              Your practitioner is reviewing your requested changes and will send an updated version.
            </Text>
          </Card>
        </AnimatedEntrance>
      ) : null}

      {canPurchase ? (
        <AnimatedEntrance delay={220}>
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Checkout</Text>
            <Text style={styles.sectionBody}>
              Buy once today, or subscribe for monthly delivery with 10% off (when every item supports
              subscriptions). Checkout opens in a secure browser on IMULAB&apos;s store.
            </Text>
            {!stackSubscriptionEligible ? (
              <Text style={styles.checkoutHint}>
                Subscribe-and-save is hidden because at least one product is one-time only. One-off checkout is still
                available.
              </Text>
            ) : null}
            <View style={styles.checkoutBreakdown}>
              <View style={styles.checkoutRow}>
                <Text style={styles.checkoutLabel}>One-off total</Text>
                <Text style={styles.checkoutValue}>{formatGbp(stackTotal)}</Text>
              </View>
              <View style={styles.checkoutRow}>
                <Text style={styles.checkoutLabel}>Subscription discount</Text>
                <Text style={styles.checkoutDiscount}>-{formatGbp(subscriptionDiscount)}</Text>
              </View>
              <View style={styles.checkoutRow}>
                <Text style={styles.checkoutLabelStrong}>Subscription total</Text>
                <Text style={styles.checkoutValueStrong}>{formatGbp(subscriptionTotal)}</Text>
              </View>
            </View>
            <PressableScale
              onPress={() => handlePurchase("subscription")}
              disabled={!!purchasing || !stackSubscriptionEligible}
              containerStyle={[
                styles.primaryActionBtn,
                (!!purchasing || !stackSubscriptionEligible) && styles.disabledAction,
              ]}
            >
              <Text style={styles.primaryActionBtnText}>
                {purchasing === "subscription"
                  ? "Processing..."
                  : stackSubscriptionEligible
                    ? "Subscribe and Save 10%"
                    : "Subscribe unavailable"}
              </Text>
            </PressableScale>
            <PressableScale
              onPress={() => handlePurchase("one_time")}
              disabled={!!purchasing}
              containerStyle={[styles.secondaryActionBtn, !!purchasing && styles.disabledAction]}
            >
              <Text style={styles.secondaryActionBtnText}>
                {purchasing === "one_time" ? "Processing..." : "Buy One-Off"}
              </Text>
            </PressableScale>
          </Card>
        </AnimatedEntrance>
      ) : null}

      {renderOrderHistory(250)}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  loadingHeader: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.lg,
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    fontFamily: theme.fonts.body,
  },
  statusText: {
    color: theme.colors.primaryLight,
    fontWeight: "700",
    textTransform: "capitalize",
    fontFamily: theme.fonts.body,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
  snapshotCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  snapshotRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  snapshotMetric: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  snapshotLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
  snapshotValue: {
    marginTop: 2,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  snapshotHint: {
    marginTop: theme.spacing.md,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  sectionCard: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
  },
  sectionBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  checkoutHint: {
    color: theme.colors.warning,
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
  disclaimerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginBottom: theme.spacing.sm,
  },
  rowCard: {
    backgroundColor: theme.colors.backgroundAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  productRow: {
    backgroundColor: theme.colors.backgroundAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  rowTitle: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
  },
  rowSubtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
  },
  rowTiming: {
    color: theme.colors.primaryLight,
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  rowMeta: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSize.xs,
  },
  rowPrice: {
    color: theme.colors.primaryLight,
    marginTop: theme.spacing.sm,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  rowSource: {
    color: theme.colors.textMuted,
    marginTop: 4,
    fontSize: theme.fontSize.xs,
  },
  productImage: {
    width: "100%",
    height: 150,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.cardSecondary,
  },
  counterToggle: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
    alignSelf: "flex-start",
  },
  counterToggleActive: {
    borderColor: "rgba(34,197,94,0.42)",
    backgroundColor: "rgba(34,197,94,0.12)",
  },
  counterToggleText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.xs,
  },
  counterToggleTextActive: {
    color: theme.colors.success,
  },
  notesInput: {
    minHeight: 90,
    backgroundColor: theme.colors.backgroundAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    color: theme.colors.text,
    padding: theme.spacing.md,
    textAlignVertical: "top",
    marginTop: theme.spacing.md,
  },
  counterAddTitle: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  counterAddHint: {
    marginTop: 4,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  counterAddWrap: {
    marginTop: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  counterAddPill: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.sm,
  },
  counterAddPillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  primaryActionBtn: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  primaryActionBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
  },
  secondaryActionBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.chip,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  secondaryActionBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
  },
  disabledAction: {
    opacity: 0.5,
  },
  rejectAction: {
    marginTop: theme.spacing.md,
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  rejectText: {
    color: theme.colors.danger,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
  },
  infoTitle: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.md,
  },
  infoText: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
  },
  checkoutBreakdown: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: 6,
  },
  checkoutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  checkoutLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  checkoutLabelStrong: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  checkoutValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  checkoutValueStrong: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  checkoutDiscount: {
    color: theme.colors.success,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
});
