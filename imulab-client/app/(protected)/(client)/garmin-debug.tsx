import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { theme } from "../../../lib/theme";
import { GARMIN_UNAVAILABLE_REASON } from "../../../lib/wearableProviders";

export default function GarminConnectionScreen() {
  const router = useRouter();

  return (
    <ScreenScaffold>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
        <Text style={styles.backBtnText}>Back</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Garmin Connection</Text>
      <Text style={styles.subtitle}>{GARMIN_UNAVAILABLE_REASON}</Text>
      <Card>
        <Text style={styles.sectionTitle}>Status: Unavailable</Text>
        <Text style={styles.meta}>
          You cannot connect Garmin yet. Garmin activity, recovery, and cycle data will appear
          only after account authorization and data sync have been verified.
        </Text>
        <Text style={styles.meta}>
          You can continue using IMULAB and manage Apple Health or Health Connect from Device Health.
        </Text>
      </Card>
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
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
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
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  meta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
});
