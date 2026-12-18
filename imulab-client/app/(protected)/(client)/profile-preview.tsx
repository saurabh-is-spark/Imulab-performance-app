import { useRouter, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { ClientOnboardingProfile } from "../../../lib/types";
import { getClientOnboardingProfile } from "../../../services/clientOnboarding";
import { buildDemoProfilePreview } from "../../../services/demoProfilePreview";

export default function ProfilePreviewScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string }>();
  const [profile, setProfile] = useState<ClientOnboardingProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user || user.role !== "client") {
        if (active) setLoading(false);
        return;
      }
      const next = await getClientOnboardingProfile(user.id);
      if (!active) return;
      setProfile(next);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const preview = useMemo(() => {
    if (!profile) return null;
    return buildDemoProfilePreview(profile);
  }, [profile]);

  function continueRoute() {
    if (params.next === "device-health") {
      router.replace("/device-health" as never);
      return;
    }
    if (params.next === "garmin-debug") {
      router.replace("/garmin-debug" as never);
      return;
    }
    router.replace("/" as never);
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl * 2 }}
    >
      <AnimatedEntrance>
        <Text style={styles.title}>Your Profile Is Ready</Text>
        <Text style={styles.subtitle}>
          This demo output is generated from the intake answers you just completed.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={50}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.cardEyebrow}>Generated summary</Text>
          <Text style={styles.cardTitle}>
            {loading ? "Building your profile..." : preview?.headline ?? "Profile setup complete"}
          </Text>
          <Text style={styles.cardBody}>
            {loading
              ? "Please wait while we finalise your profile output."
              : preview?.summary ??
                "Your intake has been saved. Continue to dashboard to see profile-driven cards."}
          </Text>
          {!loading && preview?.focusAreas.length ? (
            <View style={styles.chipRow}>
              {preview.focusAreas.map((focus) => (
                <View key={focus} style={styles.chip}>
                  <Text style={styles.chipText}>{focus}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={85}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Demo Recipe Suggestions</Text>
          <Text style={styles.sectionSubtitle}>
            Example meal ideas mapped to your current goals and diet style.
          </Text>
          {loading ? (
            <Text style={styles.loadingText}>Generating suggestions...</Text>
          ) : preview?.recipeSuggestions.length ? (
            preview.recipeSuggestions.map((recipe) => (
              <View key={recipe.id} style={styles.recipeCard}>
                <Text style={styles.recipeMoment}>{recipe.mealMoment}</Text>
                <Text style={styles.recipeTitle}>{recipe.title}</Text>
                <Text style={styles.recipeSubtitle}>{recipe.subtitle}</Text>
                <Text style={styles.recipeMacros}>
                  {recipe.calories} kcal • P {recipe.proteinGrams}g • C {recipe.carbsGrams}g • F {recipe.fatsGrams}g
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.loadingText}>No recipe suggestions yet.</Text>
          )}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={120}>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.primaryButton} onPress={continueRoute} activeOpacity={0.86}>
            <Text style={styles.primaryButtonText}>Continue</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.replace("/onboarding" as never)}
            activeOpacity={0.86}
          >
            <Text style={styles.secondaryButtonText}>Edit intake answers</Text>
          </TouchableOpacity>
        </View>
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  card: {
    marginBottom: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
  cardEyebrow: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  cardBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  chipRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  chip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  chipText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  loadingText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  recipeCard: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  recipeMoment: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  recipeTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  recipeSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 19,
    marginTop: 4,
    fontFamily: theme.fonts.body,
  },
  recipeMacros: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.mono,
  },
  actions: {
    gap: theme.spacing.sm,
  },
  primaryButton: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: theme.spacing.sm + 2,
  },
  primaryButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "900",
    fontFamily: theme.fonts.body,
  },
  secondaryButton: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: theme.spacing.sm + 2,
  },
  secondaryButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
});
