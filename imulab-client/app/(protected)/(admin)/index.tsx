import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { theme } from "../../../lib/theme";

export default function AdminDashboard() {
  const router = useRouter();
  const { signOut } = useAuth();

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <Text style={styles.title}>Admin Console</Text>
        <Text style={styles.subtitle}>
          Manage user-linking operations and maintain platform integrity.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={120}>
        <TouchableOpacity
          style={styles.touchTarget}
          onPress={() => router.push("/(protected)/(admin)/assign-client")}
          activeOpacity={0.85}
        >
          <Card variant="elevated" style={styles.card}>
            <Text style={styles.cardTitle}>Assign Client to Partner</Text>
            <Text style={styles.cardSubtitle}>
              Link a client to a practitioner to enable secure access and support flows.
            </Text>
          </Card>
        </TouchableOpacity>
      </AnimatedEntrance>

      <AnimatedEntrance delay={180}>
        <TouchableOpacity
          style={styles.touchTarget}
          onPress={() => router.push("/(protected)/(admin)/wearables")}
          activeOpacity={0.85}
        >
          <Card variant="elevated" style={styles.card}>
            <Text style={styles.cardTitle}>Wearable Integration Mock</Text>
            <Text style={styles.cardSubtitle}>
              Preview device-health connection status, sync timestamps, and client-level wearable context.
            </Text>
          </Card>
        </TouchableOpacity>
      </AnimatedEntrance>

      <AnimatedEntrance delay={220}>
        <TouchableOpacity
          style={styles.touchTarget}
          onPress={() => router.push("/(protected)/(admin)/payouts")}
          activeOpacity={0.85}
        >
          <Card variant="elevated" style={styles.card}>
            <Text style={styles.cardTitle}>Commission payouts</Text>
            <Text style={styles.cardSubtitle}>
              Full ledger across partners: search, filter, mark lines paid, and trigger partner in-app
              notifications (mock).
            </Text>
          </Card>
        </TouchableOpacity>
      </AnimatedEntrance>

      <AnimatedEntrance delay={260}>
        <TouchableOpacity
          style={styles.touchTarget}
          onPress={() => router.push("/(protected)/(admin)/email-broadcast")}
          activeOpacity={0.85}
        >
          <Card variant="elevated" style={styles.card}>
            <Text style={styles.cardTitle}>Email partners & clients</Text>
            <Text style={styles.cardSubtitle}>
              Compose a broadcast: mock log plus in-app copy for partners; wire an ESP for real
              delivery.
            </Text>
          </Card>
        </TouchableOpacity>
      </AnimatedEntrance>

      <AnimatedEntrance delay={300}>
        <View style={styles.signOutWrap}>
          <TouchableOpacity style={styles.signOutBtn} onPress={() => void signOut()} activeOpacity={0.85}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 2,
  },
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
  touchTarget: {
    borderRadius: theme.borderRadius.lg,
  },
  card: {
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    lineHeight: 21,
  },
  signOutWrap: {
    marginTop: theme.spacing.lg,
  },
  signOutBtn: {
    padding: theme.spacing.lg,
    alignItems: "center",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.5)",
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  signOutText: {
    color: theme.colors.danger,
    fontWeight: "700",
    fontSize: theme.fontSize.md,
  },
});
