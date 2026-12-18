import { useEffect, useMemo, useState } from "react";
import {
  Linking,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../../../auth/AuthContext";
import { Card } from "../../../components/Card";
import { ProgrammeSectionCard } from "../../../components/ProgrammeSectionCard";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { WellnessDisclaimer } from "../../../components/WellnessDisclaimer";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { CarePlan, StackItem } from "../../../lib/types";
import { getCarePlansForClient } from "../../../services/api";

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((entry) => entry.id === plan.activeVersionId) ?? plan.versions[0];
}

function formatUpdatedAt(updatedAt?: string) {
  if (!updatedAt) return "";
  const d = new Date(updatedAt);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function buildProgrammeShareText(
  plan: CarePlan | null,
  trainingBody: string,
  nutritionBody: string
): string {
  const lines: string[] = ["IMULAB: Your plan"];
  if (plan?.updatedAt) {
    lines.push(`Updated ${formatUpdatedAt(plan.updatedAt)}`);
  }
  lines.push("");
  if (trainingBody.trim()) {
    lines.push("Training", trainingBody.trim(), "");
  }
  if (nutritionBody.trim()) {
    lines.push("Nutrition", nutritionBody.trim(), "");
  }
  lines.push("Educational / coach guidance, not medical advice.");
  return lines.join("\n");
}

/** Practitioner-led plan hub (route id `stack`); copy uses inclusive “plan” framing. */
export default function StackScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<CarePlan[]>([]);
  const [takenToday, setTakenToday] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "client") {
        setLoading(false);
        return;
      }
      try {
        const carePlanData = await getCarePlansForClient(user.id);
        setPlans(carePlanData);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [user]);

  const latestPlan = plans[0] ?? null;
  const activeVersion = latestPlan ? getActiveVersion(latestPlan) : null;
  const stackItems: StackItem[] = activeVersion?.stackItems ?? [];
  const lastUpdated = formatUpdatedAt(latestPlan?.updatedAt);

  const trainingPlan = activeVersion?.trainingPlan;
  const nutritionPlan = activeVersion?.nutritionPlan;
  const attachments = activeVersion?.programmeAttachments ?? [];

  const hasTraining = Boolean(trainingPlan?.bodyMarkdown?.trim());
  const hasNutrition = Boolean(nutritionPlan?.bodyMarkdown?.trim());
  const hasAttachments = attachments.length > 0;
  const hasProgrammeCopy = hasTraining || hasNutrition;

  const itemsForDisplay = useMemo(() => {
    return stackItems.slice().sort((a, b) => a.productId.localeCompare(b.productId));
  }, [stackItems]);

  const hasProductLines = itemsForDisplay.length > 0;
  const hasAnyPlan = Boolean(latestPlan);
  const hasRenderableContent = hasProgrammeCopy || hasAttachments || hasProductLines;
  const showUpdated =
    Boolean(lastUpdated) && (hasProgrammeCopy || hasAttachments || hasProductLines);

  async function shareProgramme() {
    const msg = buildProgrammeShareText(
      latestPlan,
      trainingPlan?.bodyMarkdown ?? "",
      nutritionPlan?.bodyMarkdown ?? ""
    );
    try {
      await Share.share({ message: msg, title: "Your plan" });
    } catch {
      /* user dismissed */
    }
  }

  if (!user) {
    return (
      <ScreenScaffold>
        <View style={styles.center}>
          <Text style={styles.centerTitle}>Please sign in</Text>
          <Text style={styles.centerSubtitle}>Log in to view your plan.</Text>
        </View>
      </ScreenScaffold>
    );
  }

  if (loading) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
      >
        <View style={{ marginTop: theme.spacing.lg }}>
          <Text style={styles.title}>Your plan</Text>
          <Text style={styles.subtitle}>Loading recommendations from your practitioner…</Text>
        </View>
        <Card style={{ marginTop: theme.spacing.lg }}>
          <Text style={styles.emptyTitle}>Preparing your plan</Text>
          <Text style={styles.emptySubtitle}>This usually takes a moment.</Text>
        </Card>
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>Your plan</Text>
        {showUpdated ? <Text style={styles.updatedAt}>Last updated {lastUpdated}</Text> : null}
      </View>

      <WellnessDisclaimer style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.md }} />

      {!hasRenderableContent ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>≋</Text>
          </View>
          <Text style={styles.emptyHeading}>Nothing listed yet</Text>
          <Text style={styles.emptyCopy}>
            {hasAnyPlan
              ? "Your practitioner may still be updating your plan. Nutrition, movement, or supplement guidance will appear here only when it’s relevant to you."
              : "When you’re ready, share blood-test results so your practitioner can shape your programme with diet, training, or supplements only if appropriate."}
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.86}
            onPress={() =>
              router.push(hasAnyPlan ? "/results" : "/order-blood-test")
            }
          >
            <Text style={styles.primaryBtnText}>
              {hasAnyPlan ? "Open Blood Test Results" : "Order Blood Test"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {hasTraining && trainingPlan ? (
            <View style={styles.sectionGap}>
              <ProgrammeSectionCard section={trainingPlan} defaultTitle="Training" />
            </View>
          ) : null}
          {hasNutrition && nutritionPlan ? (
            <View style={styles.sectionGap}>
              <ProgrammeSectionCard section={nutritionPlan} defaultTitle="Nutrition" />
            </View>
          ) : null}

          {hasAttachments ? (
            <View style={styles.sectionGap}>
              <Text style={styles.attachmentsHeading}>Files from your practitioner</Text>
              {attachments.map((file) => (
                <TouchableOpacity
                  key={file.id}
                  style={styles.attachmentRow}
                  activeOpacity={0.85}
                  onPress={() => {
                    void Linking.openURL(file.url);
                  }}
                >
                  <Text style={styles.attachmentName} numberOfLines={1}>
                    {file.label || file.fileName}
                  </Text>
                  <Text style={styles.attachmentAction}>Open</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {hasProgrammeCopy ? (
            <TouchableOpacity
              style={styles.shareBtn}
              activeOpacity={0.86}
              onPress={() => void shareProgramme()}
            >
              <Text style={styles.shareBtnText}>Share programme text</Text>
            </TouchableOpacity>
          ) : null}

          {hasProductLines ? (
            <View style={{ marginTop: theme.spacing.lg }}>
              <Text style={styles.productsKicker}>Product notes</Text>
              {itemsForDisplay.map((item) => {
                const key = item.productId;
                const on = Boolean(takenToday[key]);
                return (
                  <Card key={item.id} style={styles.supplementCard}>
                    <View style={styles.supplementRow}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.supplementName} numberOfLines={1}>
                          {item.productId}
                        </Text>
                        <Text style={styles.supplementMeta} numberOfLines={2}>
                          {item.reason || "Personalised to your markers and goals."}
                        </Text>
                      </View>
                      <View style={styles.rightCol}>
                        <Text style={styles.dosageText}>
                          {item.quantity}× {item.frequency}
                        </Text>
                        <TouchableOpacity
                          style={[styles.togglePill, on ? styles.togglePillOn : styles.togglePillOff]}
                          onPress={() => setTakenToday((prev) => ({ ...prev, [key]: !prev[key] }))}
                          activeOpacity={0.85}
                        >
                          <Text style={[styles.toggleText, on ? styles.toggleTextOn : styles.toggleTextOff]}>
                            {on ? "taken" : "not taken"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : hasAnyPlan ? (
            <Text style={styles.softNote}>
              No supplement list on this plan yet, your practitioner may add products separately.
            </Text>
          ) : null}

          <TouchableOpacity style={styles.rebuildLink} activeOpacity={0.86}>
            <Text style={styles.rebuildLinkText}>Request a plan update</Text>
          </TouchableOpacity>
        </>
      )}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing.xl,
  },
  centerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  centerSubtitle: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  headerRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: "300",
    fontFamily: theme.fonts.body,
  },
  updatedAt: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  sectionGap: {
    marginBottom: theme.spacing.lg,
  },
  attachmentsHeading: {
    fontSize: theme.editorial.kickerSize,
    fontWeight: theme.fontWeight.semibold,
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    color: theme.editorial.kickerColor,
    marginBottom: theme.spacing.sm,
  },
  attachmentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.editorial.ruleColor,
    marginBottom: theme.spacing.sm,
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  attachmentName: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginRight: theme.spacing.md,
  },
  attachmentAction: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
  },
  shareBtn: {
    alignSelf: "flex-start",
    marginBottom: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.editorial.ruleColor,
  },
  shareBtnText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    letterSpacing: 0.3,
  },
  productsKicker: {
    fontSize: theme.editorial.kickerSize,
    fontWeight: theme.fontWeight.semibold,
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    color: theme.editorial.kickerColor,
    marginBottom: theme.spacing.sm,
  },
  softNote: {
    marginTop: theme.spacing.md,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  emptyState: {
    marginTop: theme.spacing.xxl,
    alignItems: "center",
    paddingHorizontal: theme.spacing.xl,
  },
  emptyIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.editorial.ruleColor,
    backgroundColor: "rgba(255,255,255,0.02)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.lg,
  },
  emptyIconText: {
    color: theme.colors.textMuted,
    fontSize: 24,
    fontFamily: theme.fonts.mono,
  },
  emptyHeading: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: "300",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.sm,
  },
  emptyCopy: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.lg,
  },
  primaryBtn: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontSize: 12,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  emptySubtitle: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textSecondary,
    fontFamily: theme.fonts.body,
  },
  supplementCard: {
    marginBottom: 7,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  supplementRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
  },
  supplementName: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: "500",
    fontFamily: theme.fonts.body,
  },
  supplementMeta: {
    marginTop: 2,
    color: theme.colors.textMuted,
    fontSize: 9,
    fontFamily: theme.fonts.body,
  },
  rightCol: {
    alignItems: "flex-end",
    gap: 8,
  },
  dosageText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontFamily: theme.fonts.mono,
  },
  togglePill: {
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
  },
  togglePillOn: {
    backgroundColor: theme.colors.primary,
  },
  togglePillOff: {
    backgroundColor: theme.colors.surfaceDarker,
  },
  toggleText: {
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.body,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  toggleTextOn: {
    color: theme.colors.background,
  },
  toggleTextOff: {
    color: theme.colors.textMuted,
  },
  rebuildLink: {
    marginTop: theme.spacing.md,
    alignSelf: "center",
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  rebuildLinkText: {
    color: theme.colors.primary,
    fontSize: 10,
    fontFamily: theme.fonts.body,
    fontWeight: "700",
  },
});
