import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { CinematicHero } from "../../../components/CinematicHero";
import { ProductImage } from "../../../components/ProductImage";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { formatGbp, formatProductPriceGbp } from "../../../lib/currency";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type {
  PartnerCommerceSummary,
  PartnerCommissionEntry,
  Product,
} from "../../../lib/types";
import {
  getPartnerCommissionLedger,
  getPartnerCommissionSummary,
  getProductsCatalog,
  getUsersByRole,
} from "../../../services/api";

function addDaysToDate(isoDate: string, days: number): Date {
  const base = new Date(isoDate);
  base.setDate(base.getDate() + days);
  return base;
}

function commissionSourceDescription(
  entry: PartnerCommissionEntry,
  partnerNameById: Record<string, string>
): string {
  if (entry.source === "esn") {
    return `ESN supplement order · ${entry.orderId}`;
  }
  if (entry.source === "blood_test") {
    return `Blood test sale · ${entry.orderId}`;
  }
  const seller =
    entry.sellingPartnerId && partnerNameById[entry.sellingPartnerId]
      ? partnerNameById[entry.sellingPartnerId]
      : entry.sellingPartnerId
        ? `Coach ${entry.sellingPartnerId}`
        : "Downline coach";
  return `Coach recruit · blood test override (${seller}) · ${entry.orderId}`;
}

export default function PartnerProducts() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [summary, setSummary] = useState<PartnerCommerceSummary | null>(null);
  const [ledger, setLedger] = useState<PartnerCommissionEntry[]>([]);
  const [clientNameById, setClientNameById] = useState<Record<string, string>>({});
  const [partnerNameById, setPartnerNameById] = useState<Record<string, string>>({});

  useEffect(() => {
    async function load() {
      if (user?.role === "partner") {
        const [catalog, summaryData, ledgerData, clientUsers, partnerUsers] = await Promise.all([
          getProductsCatalog(),
          getPartnerCommissionSummary(user.id),
          getPartnerCommissionLedger(user.id),
          getUsersByRole("client"),
          getUsersByRole("partner"),
        ]);
        setProducts(catalog);
        setSummary(summaryData);
        setLedger(ledgerData);
        setClientNameById(
          Object.fromEntries(clientUsers.map((client) => [client.id, client.name]))
        );
        setPartnerNameById(
          Object.fromEntries(partnerUsers.map((partner) => [partner.id, partner.name]))
        );
      } else {
        const catalog = await getProductsCatalog();
        setProducts(catalog);
      }
      setLoading(false);
    }
    load();
  }, [user]);

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl }}
    >
      <AnimatedEntrance>
        <CinematicHero
          imageUrl="https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/67546043ecaebd616f6df819_team.png"
          title="Supplement Catalogue"
          subtitle="Legacy ESN catalogue · SiS catalogue unavailable."
          height={200}
        />
      </AnimatedEntrance>

      <AnimatedEntrance delay={40}>
        <Text style={styles.title}>Product Information</Text>
        <Text style={styles.subtitle}>
          Catalogue listings do not establish suitability for a blood result or an
          approved dose. Product recommendations require approved product and clinical mappings.
        </Text>
      </AnimatedEntrance>

      {user?.role === "partner" ? (
        <AnimatedEntrance delay={65}>
          <Card style={styles.revenueCard}>
            <Text style={styles.revenueTitle}>Revenue Breakdown</Text>
            <View style={styles.revenueRow}>
              <Text style={styles.revenueLabel}>Gross supplement revenue</Text>
              <Text style={styles.revenueValue}>{formatGbp(summary?.grossRevenue ?? 0)}</Text>
            </View>
            <View style={styles.revenueRow}>
              <Text style={styles.revenueLabel}>Partner commission</Text>
              <Text style={styles.revenueValueAccent}>
                {formatGbp(summary?.partnerCommissionTotal ?? 0)}
              </Text>
            </View>
            <View style={styles.revenueRow}>
              <Text style={styles.revenueLabel}>Orders</Text>
              <Text style={styles.revenueValue}>{summary?.orders ?? 0}</Text>
            </View>
          </Card>
        </AnimatedEntrance>
      ) : null}

      {loading ? (
        Array.from({ length: 3 }).map((_, index) => (
          <Card key={`product-skeleton-${index}`} style={styles.card}>
            <SkeletonBlock width="45%" height={16} style={{ marginBottom: 12 }} />
            <SkeletonBlock width="100%" height={12} style={{ marginBottom: 8 }} />
            <SkeletonBlock width="70%" height={12} />
          </Card>
        ))
      ) : (
        products.map((product, index) => (
          <AnimatedEntrance key={product.id} delay={110 + index * 60}>
            <Card variant="elevated" style={styles.card}>
              <ProductImage
                imageUrl={product.imageUrl}
                label={`${product.brand} ${product.name}`}
                style={styles.productImage}
              />
              <Text style={styles.brandLabel}>{product.brand}</Text>
              <Text style={styles.cardTitle}>{product.name}</Text>
              <Text style={styles.cardDesc}>{product.description}</Text>

              <View style={styles.badgeRow}>
                {product.badges.map((badge) => (
                  <View key={`${product.id}-${badge}`} style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.detailsList}>
                {product.details.map((detail) => (
                  <Text key={`${product.id}-${detail}`} style={styles.detailLine}>
                    • {detail}
                  </Text>
                ))}
              </View>

              <View style={styles.row}>
                <Text style={styles.price}>{formatProductPriceGbp(product)}</Text>
                <Text style={styles.meta}>
                  {product.subscriptionEligible ? "Subscription eligible" : "One-time"}
                </Text>
              </View>
              <Text style={styles.sourceText}>
                Source: ESN · {product.sourceUrl.replace(/^https:\/\/www\.esn\.com\/(?:en\/)?products\//, "")}
              </Text>
              <Text style={styles.syncText}>
                {product.livePriceSyncedAt
                  ? `Live price synced ${new Date(product.livePriceSyncedAt).toLocaleTimeString()}`
                  : "Using fallback catalog values"}
              </Text>
            </Card>
          </AnimatedEntrance>
        ))
      )}

      {user?.role === "partner" ? (
        <AnimatedEntrance delay={250}>
          <Card style={styles.ledgerCard}>
            <Text style={styles.ledgerTitle}>Commission Ledger</Text>
            <Text style={styles.ledgerHint}>
              View where revenue came from, when it landed, and payout timing. Coach recruits:{" "}
              <Text style={styles.ledgerHintStrong}>
                3% of blood test gross for 12 months
              </Text>{" "}
              after they join, no Pro plan required (supplements excluded). Yearly Coach Pro adds a separate £50
              bonus.
            </Text>
            {ledger.length === 0 ? (
              <Text style={styles.ledgerEmpty}>No commission entries yet.</Text>
            ) : (
              ledger.map((entry) => {
                const expectedDate = addDaysToDate(entry.createdAt, 7);
                const adminMarkedPaid = entry.payoutStatus === "paid";
                return (
                  <View key={entry.id} style={styles.ledgerRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.ledgerClient}>
                        {clientNameById[entry.clientId] ?? `Client ${entry.clientId}`}
                      </Text>
                      <Text style={styles.ledgerMeta}>
                        {commissionSourceDescription(entry, partnerNameById)}
                      </Text>
                      <Text style={styles.ledgerMeta}>
                        Sold {new Date(entry.createdAt).toLocaleDateString("en-GB")}
                      </Text>
                    </View>
                    <View style={styles.ledgerAmounts}>
                      <Text style={styles.ledgerGross}>{formatGbp(entry.grossRevenue)}</Text>
                      <Text style={styles.ledgerCommission}>
                        You {formatGbp(entry.partnerCommission)}
                      </Text>
                      <Text style={adminMarkedPaid ? styles.paidText : styles.pendingText}>
                        {adminMarkedPaid && entry.paidAt
                          ? `Paid ${new Date(entry.paidAt).toLocaleDateString("en-GB")}`
                          : `Pending · typical run ${expectedDate.toLocaleDateString("en-GB")}`}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        </AnimatedEntrance>
      ) : null}

      <AnimatedEntrance delay={260}>
        <Card style={styles.comingSoon}>
          <Text style={styles.comingSoonTitle}>Recommendation Availability</Text>
          <Text style={styles.comingSoonText}>
            Approved automatic product mappings are unavailable. SiS products await
            supplier inputs, and Nike × SiS branding requires recorded permission.
          </Text>
        </Card>
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.sm,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
    lineHeight: 22,
  },
  revenueCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: "rgba(18, 18, 18, 0.9)",
  },
  revenueTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.sm,
  },
  revenueRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
  },
  revenueLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  revenueValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  revenueValueAccent: {
    color: theme.colors.success,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  card: {
    marginBottom: theme.spacing.lg,
  },
  productImage: {
    width: "100%",
    height: 180,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.backgroundAlt,
  },
  brandLabel: {
    color: theme.colors.primaryLight,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    marginBottom: theme.spacing.xs,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "700",
  },
  cardDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    lineHeight: 21,
  },
  badgeRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    flexWrap: "wrap",
    marginTop: theme.spacing.sm,
  },
  badge: {
    backgroundColor: theme.colors.chip,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 4,
    paddingHorizontal: theme.spacing.sm,
  },
  badgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  detailsList: {
    marginTop: theme.spacing.sm,
    gap: 4,
  },
  detailLine: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
  row: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  price: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
  },
  sourceText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
  },
  syncText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
  },
  ledgerCard: {
    marginBottom: theme.spacing.lg,
  },
  ledgerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  ledgerHint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    lineHeight: 21,
  },
  ledgerHintStrong: {
    color: theme.colors.primaryLight,
    fontWeight: "700",
  },
  ledgerEmpty: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  ledgerRow: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  ledgerClient: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  ledgerMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  ledgerAmounts: {
    alignItems: "flex-end",
  },
  ledgerGross: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  ledgerCommission: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    fontWeight: "700",
  },
  pendingText: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    fontWeight: "700",
  },
  paidText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    fontWeight: "700",
  },
  comingSoon: {
    backgroundColor: theme.colors.cardSecondary,
  },
  comingSoonTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
  },
  comingSoonText: {
    color: theme.colors.textSecondary,
    lineHeight: 21,
    fontSize: theme.fontSize.sm,
  },
});
