import { useEffect, useState } from "react";
import { Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { PressableScale } from "../../../components/PressableScale";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { theme } from "../../../lib/theme";
import type { CarePlan, SessionUser, TestRecommendation } from "../../../lib/types";
import {
  getCarePlansForPartnerClient,
  getClientsByPartnerId,
  updatePartnerCarePlanDraft,
} from "../../../services/api";

type RetestRow = {
  id: string;
  planId: string;
  clientId: string;
  clientName: string;
  testId: string;
  testName: string;
  scheduledFor: string;
  purchaseUrl?: string;
  reminderOffsetsDays: number[];
  remindersDisabled: boolean;
  purchasedAt?: string;
};

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((version) => version.id === plan.activeVersionId) ?? plan.versions[0];
}

function parseReminderOffsets(raw: string): number[] | null {
  const values = raw
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((entry) => Number.isFinite(entry) && entry > 0)
    .sort((left, right) => right - left);

  if (!values.length) return null;
  return Array.from(new Set(values));
}

function buildRows(clients: SessionUser[], plansByClient: Map<string, CarePlan[]>): RetestRow[] {
  const rows: RetestRow[] = [];

  for (const client of clients) {
    const plans = plansByClient.get(client.id) ?? [];
    for (const plan of plans) {
      const active = getActiveVersion(plan);
      for (const test of active.testRecommendations) {
        if (!test.scheduledFor) continue;
        rows.push({
          id: `${plan.id}-${test.id}`,
          planId: plan.id,
          clientId: client.id,
          clientName: client.name,
          testId: test.id,
          testName: test.name,
          scheduledFor: test.scheduledFor,
          purchaseUrl: test.purchaseUrl,
          reminderOffsetsDays: test.reminderOffsetsDays ?? [14, 10, 7, 3, 1],
          remindersDisabled: Boolean(test.remindersDisabled),
          purchasedAt: test.purchasedAt,
        });
      }
    }
  }

  return rows.sort((left, right) => left.scheduledFor.localeCompare(right.scheduledFor));
}

export default function PartnerRetestAlertsScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [clients, setClients] = useState<SessionUser[]>([]);
  const [plansByClient, setPlansByClient] = useState<Map<string, CarePlan[]>>(new Map());
  const [rows, setRows] = useState<RetestRow[]>([]);
  const [offsetDrafts, setOffsetDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "partner") {
        setLoading(false);
        return;
      }

      const clientData = await getClientsByPartnerId(user.id);
      const planEntries = await Promise.all(
        clientData.map(async (client) => ({
          clientId: client.id,
          plans: await getCarePlansForPartnerClient(user.id, client.id),
        }))
      );

      const nextPlansByClient = new Map<string, CarePlan[]>();
      for (const entry of planEntries) {
        nextPlansByClient.set(entry.clientId, entry.plans);
      }

      const nextRows = buildRows(clientData, nextPlansByClient);
      setClients(clientData);
      setPlansByClient(nextPlansByClient);
      setRows(nextRows);
      setOffsetDrafts(
        Object.fromEntries(nextRows.map((row) => [row.id, row.reminderOffsetsDays.join(", ")]))
      );
      setLoading(false);
    }

    load();
  }, [user]);

  async function persistRowUpdate(row: RetestRow, update: Partial<TestRecommendation>) {
    if (!user || user.role !== "partner") return;

    const planList = plansByClient.get(row.clientId) ?? [];
    const plan = planList.find((entry) => entry.id === row.planId);
    if (!plan) return;

    const active = getActiveVersion(plan);
    const nextTests = active.testRecommendations.map((entry) => {
      if (entry.id !== row.testId) return entry;
      return {
        ...entry,
        ...update,
      };
    });

    setSavingRowId(row.id);
    try {
      const updated = await updatePartnerCarePlanDraft(plan.id, user.id, {
        testRecommendations: nextTests,
      });

      const nextPlansByClient = new Map(plansByClient);
      nextPlansByClient.set(
        row.clientId,
        (nextPlansByClient.get(row.clientId) ?? []).map((entry) =>
          entry.id === updated.id ? updated : entry
        )
      );

      const nextRows = buildRows(clients, nextPlansByClient);
      setPlansByClient(nextPlansByClient);
      setRows(nextRows);
      setOffsetDrafts((prev) => {
        const next = { ...prev };
        for (const nextRow of nextRows) {
          next[nextRow.id] = next[nextRow.id] ?? nextRow.reminderOffsetsDays.join(", ");
        }
        return next;
      });
    } finally {
      setSavingRowId(null);
    }
  }

  async function handleToggleDisable(row: RetestRow) {
    await persistRowUpdate(row, { remindersDisabled: !row.remindersDisabled });
  }

  async function handleMarkPurchased(row: RetestRow) {
    await persistRowUpdate(row, {
      purchasedAt: row.purchasedAt ? undefined : new Date().toISOString(),
      remindersDisabled: row.purchasedAt ? row.remindersDisabled : true,
    });
  }

  async function handleSendProd(row: RetestRow) {
    await persistRowUpdate(row, {
      reason: `${row.testName} reminder sent by partner on ${new Date().toLocaleDateString("en-GB")}.`,
    });
    Alert.alert("Prod sent", `Reminder sent for ${row.clientName}.`);
  }

  async function handleSaveOffsets(row: RetestRow) {
    const parsed = parseReminderOffsets(offsetDrafts[row.id] ?? "");
    if (!parsed) {
      Alert.alert("Invalid reminders", "Use comma-separated day values, for example: 14, 10, 7, 3, 1.");
      return;
    }

    await persistRowUpdate(row, { reminderOffsetsDays: parsed });
  }

  async function handleOpenPurchaseUrl(url?: string) {
    if (!url) {
      Alert.alert("No link", "No purchase link is available for this retest.");
      return;
    }

    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      Alert.alert("Link unavailable", "Unable to open purchase link.");
      return;
    }

    await Linking.openURL(url);
  }

  if (loading) {
    return (
      <ScreenScaffold scroll contentContainerStyle={styles.content}>
        <View style={styles.loadingWrap}>
          <SkeletonBlock width={190} height={24} style={{ marginBottom: 10 }} />
          <SkeletonBlock width="72%" height={13} />
        </View>
        <Card style={styles.card}>
          <SkeletonBlock width="48%" height={15} style={{ marginBottom: 10 }} />
          <SkeletonBlock width="100%" height={54} radius={10} />
        </Card>
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance delay={20}>
        <Text style={styles.title}>Retest Alerts</Text>
        <Text style={styles.subtitle}>
          Manage reminders, mark purchases, and send partner prods for upcoming retests.
        </Text>
      </AnimatedEntrance>

      {rows.length === 0 ? (
        <AnimatedEntrance delay={60}>
          <Card style={styles.card}>
            <Text style={styles.emptyTitle}>No upcoming retests yet</Text>
            <Text style={styles.emptyBody}>
              Confirm retests from Supplement Plan Builder to populate this page.
            </Text>
          </Card>
        </AnimatedEntrance>
      ) : (
        rows.map((row, index) => {
          const isSaving = savingRowId === row.id;
          return (
            <AnimatedEntrance key={row.id} delay={60 + index * 28}>
              <Card style={styles.card}>
                <Text style={styles.clientName}>{row.clientName}</Text>
                <Text style={styles.testName}>{row.testName}</Text>
                <Text style={styles.metaText}>Retest date: {row.scheduledFor}</Text>
                <Text style={styles.metaText}>Reminders: {row.reminderOffsetsDays.join(", ")} days before</Text>
                <Text style={row.purchasedAt ? styles.goodText : styles.pendingText}>
                  {row.purchasedAt ? "Purchased" : "Not purchased"}
                </Text>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleToggleDisable(row)}
                    disabled={isSaving}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.secondaryBtnText}>
                      {row.remindersDisabled ? "Enable Reminders" : "Disable Reminders"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleMarkPurchased(row)}
                    disabled={isSaving}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.secondaryBtnText}>
                      {row.purchasedAt ? "Unmark Purchased" : "Mark Purchased"}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleSendProd(row)}
                    disabled={isSaving}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.secondaryBtnText}>Send Prod</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleOpenPurchaseUrl(row.purchaseUrl)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.secondaryBtnText}>Open Purchase Link</Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  value={offsetDrafts[row.id] ?? row.reminderOffsetsDays.join(", ")}
                  onChangeText={(value) =>
                    setOffsetDrafts((prev) => ({
                      ...prev,
                      [row.id]: value,
                    }))
                  }
                  style={styles.offsetInput}
                  placeholder="Reminder days e.g. 14, 10, 7, 3, 1"
                  placeholderTextColor={theme.colors.textMuted}
                />

                <PressableScale
                  onPress={() => handleSaveOffsets(row)}
                  disabled={isSaving}
                  containerStyle={[styles.primaryBtn, isSaving && styles.disabledBtn]}
                >
                  <Text style={styles.primaryBtnText}>{isSaving ? "Saving..." : "Save Reminders"}</Text>
                </PressableScale>
              </Card>
            </AnimatedEntrance>
          );
        })
      )}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 3,
  },
  loadingWrap: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.md,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    lineHeight: 20,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  emptyBody: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
  },
  clientName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  testName: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    marginTop: 3,
  },
  metaText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
  },
  pendingText: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
    fontWeight: "700",
  },
  goodText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
    fontWeight: "700",
  },
  actionRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
  },
  secondaryBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  offsetInput: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    fontSize: theme.fontSize.xs,
  },
  primaryBtn: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
  },
  disabledBtn: {
    opacity: 0.5,
  },
});
