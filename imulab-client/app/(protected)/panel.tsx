import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import { AnimatedEntrance } from "../../components/AnimatedEntrance";
import { Card } from "../../components/Card";
import { HealthScoreBadge } from "../../components/HealthScoreBadge";
import { MarkerCard } from "../../components/MarkerCard";
import { ScreenScaffold } from "../../components/ScreenScaffold";
import { theme } from "../../lib/theme";
import type { Panel } from "../../lib/types";
import {
  computeHealthScore,
  getAIInterpretation,
  getPanelById,
  getPanelForClientById,
  getPanelForPartnerById,
} from "../../services/api";

export default function PanelScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id as string;
  const router = useRouter();
  const { user } = useAuth();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!id || !user) {
        setLoading(false);
        return;
      }

      const data =
        user.role === "admin"
          ? await getPanelById(id)
          : user.role === "partner"
            ? await getPanelForPartnerById(id, user.id)
            : await getPanelForClientById(id, user.id);

      setPanel(data);
      setLoading(false);
    }

    load();
  }, [id, user]);

  if (loading) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading panel...</Text>
      </ScreenScaffold>
    );
  }

  if (!panel) {
    return (
      <ScreenScaffold contentContainerStyle={styles.center}>
        <Text style={styles.error}>Panel not found or unavailable.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go back</Text>
        </TouchableOpacity>
      </ScreenScaffold>
    );
  }

  const healthScore = computeHealthScore(panel.markers);
  const aiSummary = getAIInterpretation(panel);

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <Text style={styles.title}>{panel.name}</Text>
        <Text style={styles.date}>{panel.date}</Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={90}>
        <Card variant="elevated" style={styles.scoreCard}>
          <HealthScoreBadge score={healthScore} size="lg" />
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={130}>
        <Card style={styles.aiCard}>
          <Text style={styles.aiTitle}>Summary</Text>
          <Text style={styles.aiText}>{aiSummary}</Text>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={180}>
        <Text style={styles.sectionTitle}>Markers</Text>
      </AnimatedEntrance>
      {panel.markers.map((marker, index) => (
        <AnimatedEntrance key={marker.id} delay={210 + index * 60}>
          <MarkerCard marker={marker} />
        </AnimatedEntrance>
      ))}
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
  },
  loadingText: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.md,
  },
  error: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  backBtn: {
    marginTop: theme.spacing.lg,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
  },
  backBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.sm,
  },
  date: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  scoreCard: {
    marginBottom: theme.spacing.lg,
    alignItems: "center",
  },
  aiCard: {
    marginBottom: theme.spacing.lg,
  },
  aiTitle: {
    color: theme.colors.text,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
  },
  aiText: {
    color: theme.colors.textSecondary,
    lineHeight: 22,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "700",
    marginBottom: theme.spacing.md,
  },
});
