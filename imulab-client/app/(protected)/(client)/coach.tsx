import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";

const SUPPORT_EMAIL = "support@imulab.com";

/**
 * James: in-app assistant entry point. Full conversational AI and store checkout integrations
 * are planned; this hub routes people to results, consent, and human support.
 */
export default function CoachScreen() {
  const router = useRouter();

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <View style={styles.hero}>
        <View style={styles.sparkleWrap}>
          <Ionicons name="sparkles" size={28} color={theme.colors.primary} />
        </View>
        <Text style={styles.title}>Ask James</Text>
        <Text style={styles.subtitle}>
          James helps you understand your blood test story, how it fits with wearables and training,
          and basic IMULAB product questions. Full chat and Shopify checkout assistant are on the
          roadmap.
        </Text>
      </View>

      <TouchableOpacity
        style={styles.primaryCard}
        onPress={() => router.push("/results" as never)}
        activeOpacity={0.88}
      >
        <Text style={styles.cardKicker}>Blood results</Text>
        <Text style={styles.cardTitle}>Review your latest markers</Text>
        <Text style={styles.cardMeta}>Open the full results list and panels you have shared.</Text>
        <Ionicons name="chevron-forward" size={20} color={theme.colors.primary} style={styles.cardChev} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryCard}
        onPress={() => router.push("/consent-center" as never)}
        activeOpacity={0.88}
      >
        <Text style={styles.cardKicker}>Sharing</Text>
        <Text style={styles.cardTitle}>Data sharing and consent</Text>
        <Text style={styles.cardMeta}>Control what your practitioner can see.</Text>
      </TouchableOpacity>

      <View style={styles.note}>
        <Text style={styles.noteText}>
          Educational support only. James does not diagnose or prescribe. For medical decisions, speak
          with your clinician or GP.
        </Text>
      </View>

      <TouchableOpacity
        style={styles.linkBtn}
        onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
        activeOpacity={0.86}
      >
        <Ionicons name="mail-outline" size={18} color={theme.colors.primary} />
        <Text style={styles.linkBtnText}>Email customer support</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.86}>
        <Text style={styles.backBtnText}>Back</Text>
      </TouchableOpacity>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  sparkleWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: theme.colors.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  primaryCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceDark,
    padding: theme.layout.cardPadding,
    paddingRight: theme.layout.cardPadding + 28,
    marginBottom: theme.spacing.md,
  },
  secondaryCard: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    padding: theme.layout.cardPadding,
    marginBottom: theme.spacing.lg,
  },
  cardKicker: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  cardMeta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  cardChev: {
    position: "absolute",
    right: theme.layout.cardPadding,
    top: theme.layout.cardPadding + 4,
  },
  note: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.backgroundAlt,
  },
  noteText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
  linkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  linkBtnText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  backBtn: {
    alignSelf: "center",
    paddingVertical: theme.spacing.sm,
  },
  backBtnText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
});
