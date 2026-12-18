import { useRouter } from "expo-router";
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

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [profileSnapshot, setProfileSnapshot] = useState<ClientOnboardingProfile | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user || user.role !== "client") return;
      const profile = await getClientOnboardingProfile(user.id);
      if (!active) return;
      setProfileSnapshot(profile);
    }
    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const preview = useMemo(() => {
    if (!profileSnapshot) return null;
    return buildDemoProfilePreview(profileSnapshot);
  }, [profileSnapshot]);

  const initials = useMemo(() => {
    if (!user?.name) return "U";
    return user.name
      .split(" ")
      .map((part) => part.trim()[0] ?? "")
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }, [user?.name]);

  const displayName = user?.name ?? "Client";
  const showGarminDebug =
    __DEV__ || (process.env.EXPO_PUBLIC_IMULAB_BACKEND ?? "").trim().toLowerCase() === "hybrid";

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl }}
    >
      <AnimatedEntrance>
        <Text style={styles.title}>Profile</Text>
        <Text style={styles.subtitle}>Your account and session preferences.</Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={100}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.sectionTitle}>Your account</Text>
          <View style={styles.identityRow}>
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>{initials}</Text>
            </View>
            <View style={styles.identityCopy}>
              <Text style={styles.identityName}>{displayName}</Text>
              <Text style={styles.identityHint}>Profile photo isn’t used in the app. Your initials help you spot this account.</Text>
            </View>
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={140}>
        {preview ? (
          <Card variant="elevated" style={styles.card}>
            <Text style={styles.sectionTitle}>Generated Intake Profile</Text>
            <Text style={styles.generatedHeadline}>{preview.headline}</Text>
            <Text style={styles.generatedBody}>{preview.summary}</Text>
            {preview.focusAreas.length ? (
              <View style={styles.focusRow}>
                {preview.focusAreas.map((focus) => (
                  <View key={focus} style={styles.focusChip}>
                    <Text style={styles.focusChipText}>{focus}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <TouchableOpacity
              style={styles.generatedAction}
              onPress={() => router.push("/profile-preview" as never)}
              activeOpacity={0.85}
            >
              <Text style={styles.generatedActionText}>Open recipe suggestions</Text>
            </TouchableOpacity>
          </Card>
        ) : null}
      </AnimatedEntrance>

      <AnimatedEntrance delay={170}>
        <Card variant="elevated" style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Name</Text>
            <Text style={styles.value}>{user?.name ?? "-"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Email</Text>
            <Text style={styles.value}>{user?.email ?? "-"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Role</Text>
            <Text style={styles.valueCaps}>{user?.role ?? "-"}</Text>
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={210}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.sectionTitle}>Sharing & Practitioner Access</Text>
          <Text style={styles.shareHint}>
            Manage consent, connect a practitioner, and control how your blood-test results are shared.
          </Text>
          <TouchableOpacity
            style={styles.consentBtn}
            onPress={() =>
              router.push("/consent-center" as never)
            }
            activeOpacity={0.85}
          >
            <Text style={styles.consentBtnText}>Open Data Sharing & Consent</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.directoryBtn}
            onPress={() =>
              router.push("/link-partner" as never)
            }
            activeOpacity={0.85}
          >
            <Text style={styles.directoryBtnText}>Open Practitioner Directory</Text>
          </TouchableOpacity>
          {showGarminDebug ? (
            <TouchableOpacity
              style={styles.debugBtn}
              onPress={() =>
                router.push("/garmin-debug" as never)
              }
              activeOpacity={0.85}
            >
              <Text style={styles.debugBtnText}>Open Garmin Debug</Text>
            </TouchableOpacity>
          ) : null}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={250}>
        <TouchableOpacity style={styles.logoutBtn} onPress={signOut} activeOpacity={0.85}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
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
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
    fontFamily: theme.fonts.body,
  },
  card: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  generatedHeadline: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  generatedBody: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  focusRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  focusChip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  focusChipText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  generatedAction: {
    marginTop: theme.spacing.md,
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
  },
  generatedActionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  identityCopy: {
    flex: 1,
    minWidth: 0,
  },
  identityName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  identityHint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: theme.colors.chip,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarFallbackText: {
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: "800",
    fontFamily: theme.fonts.mono,
  },
  row: {
    marginBottom: theme.spacing.md,
  },
  label: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  value: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "600",
    fontFamily: theme.fonts.body,
  },
  valueCaps: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    textTransform: "capitalize",
    fontFamily: theme.fonts.body,
  },
  consentBtn: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.lg,
    alignItems: "center",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    marginBottom: theme.spacing.md,
  },
  consentBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  shareHint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  directoryBtn: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.lg,
    alignItems: "center",
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
  },
  directoryBtnText: {
    color: theme.colors.background,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  debugBtn: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.md,
    alignItems: "center",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
  },
  debugBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  logoutBtn: {
    padding: theme.spacing.lg,
    alignItems: "center",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.4)",
    backgroundColor: "rgba(248, 113, 113, 0.12)",
  },
  logoutText: {
    color: theme.colors.danger,
    fontWeight: "700",
    fontSize: theme.fontSize.md,
    fontFamily: theme.fonts.body,
  },
});
