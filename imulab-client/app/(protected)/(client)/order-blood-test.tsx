import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ProductImage } from "../../../components/ProductImage";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { WellnessDisclaimer } from "../../../components/WellnessDisclaimer";
import { openExternalCheckout } from "../../../lib/openExternalCheckout";
import { IMULAB_RETEST_CATALOG } from "../../../lib/testCatalog";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { Product } from "../../../lib/types";
import { getDataSharingConsent, getPanelsByClientId, getProductsCatalog, placeLabOrder } from "../../../services/api";
import { ClientRequestError } from "../../../lib/authenticatedClient";
import type { CycleTimingInsight } from "../../../services/cycleInsights";
import { getCycleTimingInsightForClient } from "../../../services/cycleInsights";

const PRODUCT_IMAGE_FALLBACK =
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/67546043ecaebd616f6df819_team.png";

const ESN_PRODUCT_URL_BY_ID: Record<string, string> = {
  "esn-p1": "https://www.esn.com/products/designer-whey-protein-powder",
  "esn-p2": "https://www.esn.com/products/esn-magnesium-bisglycinate-capsules",
  "esn-p3": "https://www.esn.com/products/electrolytes-zero",
  "esn-p4": "https://www.esn.com/products/esn-ultrapure-creatine-monohydrate",
};

function resolveProductUrl(product: Product): string {
  const override = ESN_PRODUCT_URL_BY_ID[product.id];
  if (override) return override;

  const trimmed = product.sourceUrl?.trim();
  if (!trimmed) return "https://www.esn.com";
  if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`;

  const esnProductMatch = trimmed.match(/esn\.com\/(?:[a-z]{2}\/)?products\/([^/?#]+)/i);
  if (esnProductMatch) {
    return `https://www.esn.com/products/${esnProductMatch[1]}`;
  }
  return trimmed;
}

function isConsentActive(
  consent: { revokedAt?: string; expiresAt?: string } | null
): boolean {
  if (!consent) return false;
  if (consent.revokedAt) return false;
  if (consent.expiresAt && new Date(consent.expiresAt).getTime() <= Date.now()) return false;
  return true;
}

export default function OrderBloodTestScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [latestPanelId, setLatestPanelId] = useState<string | null>(null);
  const [hasActiveConsent, setHasActiveConsent] = useState(false);
  const [cycleInsight, setCycleInsight] = useState<CycleTimingInsight | null>(null);

  useEffect(() => {
    async function loadProducts() {
      try {
        setCatalogLoading(true);
        setCatalogError(null);
        const catalog = await getProductsCatalog();
        setProducts(catalog.slice(0, 4));
      } catch (error) {
        setProducts([]);
        setCatalogError(error instanceof Error ? error.message : "Unable to load products.");
      } finally {
        setCatalogLoading(false);
      }
    }
    void loadProducts();
  }, []);

  useEffect(() => {
    async function loadShareState() {
      if (!user || user.role !== "client") {
        setLatestPanelId(null);
        setHasActiveConsent(false);
        setCycleInsight(null);
        return;
      }

      try {
        const panels = await getPanelsByClientId(user.id);
        const latest = panels
          .slice()
          .sort((a, b) => b.date.localeCompare(a.date))[0];
        setLatestPanelId(latest?.id ?? null);

        if (!user.linkedPartnerId) {
          setHasActiveConsent(false);
          return;
        }

        const consent = await getDataSharingConsent(user.id, user.linkedPartnerId);
        setHasActiveConsent(isConsentActive(consent));
      } catch {
        setLatestPanelId(null);
        setHasActiveConsent(false);
      }
    }

    void loadShareState();
  }, [user]);

  useEffect(() => {
    async function loadCycleInsight() {
      if (!user || user.role !== "client") {
        setCycleInsight(null);
        return;
      }

      try {
        const insight = await getCycleTimingInsightForClient(user.id);
        setCycleInsight(insight);
      } catch {
        setCycleInsight(null);
      }
    }

    void loadCycleInsight();
  }, [user]);

  /** Why the laboratory order was not placed, in the athlete's words. */
  function orderRefusal(error: unknown): string {
    if (error instanceof ClientRequestError) {
      if (error.code === "CONFLICT" && error.serverCode === "PROFILE_INCOMPLETE") return "Add your name, date of birth and sex to your profile before ordering a test.";
      if (error.code === "CONFLICT" && error.serverCode === "ORDER_IN_PROGRESS") return "An order is already on its way to the laboratory. Check your results screen before placing another.";
      if (error.code === "ACCESS_DENIED") return "Ordering is not switched on for your account yet.";
      if (error.code === "AUTH_REQUIRED" || error.code === "SESSION_EXPIRED") return "Please sign in again to order a test.";
      return "The laboratory order could not be placed right now. Nothing was ordered.";
    }
    return error instanceof Error && error.message ? error.message : "The laboratory order could not be placed right now.";
  }

  async function openPurchase(url: string, id: string, panelName?: string) {
    setOpeningId(id);
    try {
      if (user?.role === "client" && panelName) {
        // The laboratory order comes first and its real state decides whether checkout opens: a refused or
        // rejected order never proceeds as if it were placed. Outside server mode the legacy mint stays best effort.
        let placed = null;
        try {
          placed = await placeLabOrder(user.id, panelName);
        } catch (error) {
          if (error instanceof ClientRequestError || (error instanceof Error && error.message.includes("cannot be ordered"))) {
            Alert.alert("Order not placed", orderRefusal(error));
            return;
          }
        }
        if (placed?.state === "failed") {
          Alert.alert("Order not accepted", placed.detail ? `The laboratory did not accept this order: ${placed.detail}` : "The laboratory did not accept this order.");
          return;
        }
      }
      await openExternalCheckout(url);
    } catch {
      Alert.alert("Checkout unavailable", "Unable to open checkout right now.");
    } finally {
      setOpeningId(null);
    }
  }

  function handleHelpChoosingTest() {
    if (!user || user.role !== "client") return;

    if (!user.linkedPartnerId) {
      router.push("/link-partner" as never);
      return;
    }

    if (!hasActiveConsent) {
      if (!latestPanelId) {
        Alert.alert(
          "No blood test available",
          "Order a blood test first, then you can share results to request a plan."
        );
        return;
      }
      router.push({
        pathname: "/share-results",
        params: { panelId: latestPanelId },
      } as never);
      return;
    }

    router.push("/plans" as never);
  }

  function handleCycleAction() {
    if (!cycleInsight?.action) return;
    if (cycleInsight.action === "complete_setup") {
      router.push("/onboarding" as never);
      return;
    }
    router.push("/device-health" as never);
  }

  const helpCtaLabel = !user?.linkedPartnerId
    ? "Link practitioner"
    : !hasActiveConsent
      ? "Share results to request plan"
      : "Open supplement plan";

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Order Blood Test</Text>
        <Text style={styles.subtitle}>
          Shop IMULAB blood tests directly. After purchase, results appear in your Blood Test Results timeline.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={35}>
        <WellnessDisclaimer style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }} />
      </AnimatedEntrance>

      {cycleInsight ? (
        <AnimatedEntrance delay={45}>
          <Card style={styles.cycleCard}>
            <View style={styles.cycleHeaderRow}>
              <View style={styles.cycleHeaderCopy}>
                <Text style={styles.cycleEyebrow}>Best Day Guidance</Text>
                <Text style={styles.cycleTitle}>Cycle-Aware Test Timing</Text>
              </View>
              <View style={styles.cycleSourceChip}>
                <Text style={styles.cycleSourceChipText}>{cycleInsight.sourceLabel}</Text>
              </View>
            </View>
            <Text style={styles.cycleBody}>{cycleInsight.guidance}</Text>
            {cycleInsight.available &&
            typeof cycleInsight.recommendedWindowStartDay === "number" &&
            typeof cycleInsight.recommendedWindowEndDay === "number" ? (
              <View style={styles.cycleWindowCard}>
                <Text style={styles.cycleWindowLabel}>Preferred window</Text>
                <Text style={styles.cycleWindow}>
                  Day {cycleInsight.recommendedWindowStartDay}-{cycleInsight.recommendedWindowEndDay}
                </Text>
                {typeof cycleInsight.currentCycleDay === "number" ? (
                  <Text style={styles.cycleWindowMeta}>Current day: {cycleInsight.currentCycleDay}</Text>
                ) : null}
              </View>
            ) : null}
            {cycleInsight.nextWindowText ? (
              <Text style={styles.cycleNext}>{cycleInsight.nextWindowText}</Text>
            ) : null}
            <Text style={styles.cycleMetaLabel}>Data source notes</Text>
            <Text style={styles.cycleMetaBody}>{cycleInsight.sourceNote}</Text>
            {cycleInsight.actionLabel ? (
              <TouchableOpacity
                style={styles.cycleActionBtn}
                onPress={handleCycleAction}
                activeOpacity={0.85}
              >
                <Text style={styles.cycleActionText}>{cycleInsight.actionLabel}</Text>
              </TouchableOpacity>
            ) : null}
          </Card>
        </AnimatedEntrance>
      ) : null}

      {IMULAB_RETEST_CATALOG.map((test, index) => (
        <AnimatedEntrance key={test.id} delay={80 + index * 70}>
          <Card style={styles.card}>
            <Image source={{ uri: test.imageUrl }} style={styles.testImage} contentFit="cover" />
            <View style={styles.imageShade} />
            <Text style={styles.testName}>{test.name}</Text>
            <Text style={styles.testSummary}>{test.summary}</Text>
            <Text style={styles.testPrice}>{test.priceLabel}</Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openPurchase(test.checkoutUrl, test.id, test.name)}
              activeOpacity={0.85}
              disabled={openingId === test.id}
            >
              <Text style={styles.actionBtnText}>{openingId === test.id ? "Opening..." : "Buy now"}</Text>
            </TouchableOpacity>
          </Card>
        </AnimatedEntrance>
      ))}

      {catalogLoading ? (
        <AnimatedEntrance delay={220}>
          <Card style={styles.productCard}>
            <Text style={styles.sectionTitle}>Loading products...</Text>
            <Text style={styles.sectionSubtitle}>
              Pulling current product catalog and checkout links.
            </Text>
          </Card>
        </AnimatedEntrance>
      ) : catalogError ? (
        <AnimatedEntrance delay={220}>
          <Card style={styles.productCard}>
            <Text style={styles.sectionTitle}>Products temporarily unavailable</Text>
            <Text style={styles.sectionSubtitle}>{catalogError}</Text>
          </Card>
        </AnimatedEntrance>
      ) : products.length ? (
        <AnimatedEntrance delay={220}>
          <Text style={styles.sectionTitle}>Featured Products</Text>
          <Text style={styles.sectionSubtitle}>
            Product recommendations shown in-app. Checkout remains secure on website.
          </Text>
          {products.map((product, index) => (
            <AnimatedEntrance key={product.id} delay={230 + index * 50}>
              <Card style={styles.productCard}>
                <View style={styles.productRow}>
                  <ProductImage
                    imageUrl={product.imageUrl}
                    fallbackImageUrl={PRODUCT_IMAGE_FALLBACK}
                    label={`${product.brand} ${product.name}`}
                    style={styles.productImage}
                  />
                  <View style={styles.productCopy}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productMeta}>{product.brand}</Text>
                    <Text style={styles.productPrice}>GBP {product.price.toFixed(2)}</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.productBtn}
                  onPress={() => openPurchase(resolveProductUrl(product), product.id)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.productBtnText}>Buy now</Text>
                </TouchableOpacity>
              </Card>
            </AnimatedEntrance>
          ))}
        </AnimatedEntrance>
      ) : (
        <AnimatedEntrance delay={220}>
          <Card style={styles.productCard}>
            <Text style={styles.sectionTitle}>No featured products yet</Text>
            <Text style={styles.sectionSubtitle}>
              Product recommendations will appear here when catalog sync is available.
            </Text>
          </Card>
        </AnimatedEntrance>
      )}

      <AnimatedEntrance delay={280}>
        <Card style={styles.noteCard}>
          <Text style={styles.noteTitle}>Need help choosing a test?</Text>
          <Text style={styles.noteBody}>
            Share your goals with your practitioner in IMULAB and they can recommend the best next panel.
          </Text>
          <TouchableOpacity style={styles.noteActionBtn} onPress={handleHelpChoosingTest} activeOpacity={0.85}>
            <Text style={styles.noteActionBtnText}>{helpCtaLabel}</Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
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
    marginBottom: theme.spacing.lg,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
  cycleCard: {
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
  },
  cycleHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  cycleHeaderCopy: {
    flex: 1,
  },
  cycleEyebrow: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  cycleTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  cycleSourceChip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  cycleSourceChipText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  cycleBody: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  cycleWindowCard: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  cycleWindowLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  cycleWindow: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    marginTop: 4,
    fontFamily: theme.fonts.mono,
  },
  cycleWindowMeta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  cycleNext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  cycleMetaLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    marginTop: theme.spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  cycleMetaBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  cycleActionBtn: {
    marginTop: theme.spacing.md,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.md,
  },
  cycleActionText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  card: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  testImage: {
    ...StyleSheet.absoluteFill,
  },
  imageShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  testName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  testSummary: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  testPrice: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.mono,
  },
  actionBtn: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: theme.spacing.sm + 2,
  },
  actionBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginTop: theme.spacing.lg,
    fontFamily: theme.fonts.body,
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  productCard: {
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  productRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.chip,
  },
  productCopy: {
    flex: 1,
  },
  productName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  productMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  productPrice: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    marginTop: 5,
    fontFamily: theme.fonts.mono,
  },
  productBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: 9,
  },
  productBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  noteCard: {
    marginTop: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
  },
  noteTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  noteBody: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  noteActionBtn: {
    marginTop: theme.spacing.md,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.md,
  },
  noteActionBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
});
