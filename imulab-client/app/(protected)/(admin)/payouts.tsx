import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { formatGbp } from "../../../lib/currency";
import { theme } from "../../../lib/theme";
import type { AdminCommissionLedgerRow } from "../../../services/contracts";
import { getAdminCommissionLedger, markCommissionsPaid } from "../../../services/api";

type FilterTab = "all" | "pending" | "paid";

function isPending(row: AdminCommissionLedgerRow): boolean {
  return row.payoutStatus !== "paid";
}

export default function AdminPayoutsScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<AdminCommissionLedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterTab>("pending");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAdminCommissionLedger();
      setRows(data);
    } catch (e) {
      Alert.alert(
        "Load failed",
        e instanceof Error ? e.message : "Could not load commission ledger."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "pending" && !isPending(r)) return false;
      if (filter === "paid" && isPending(r)) return false;
      if (!q) return true;
      return (
        r.partnerName.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  const pendingSelected = useMemo(
    () => [...selectedIds].filter((id) => rows.find((r) => r.id === id && isPending(r))),
    [selectedIds, rows]
  );

  function toggleRow(id: string) {
    const row = rows.find((r) => r.id === id);
    if (!row || !isPending(row)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllVisiblePending() {
    const pendingVisible = filtered.filter(isPending).map((r) => r.id);
    setSelectedIds(new Set(pendingVisible));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  async function handleMarkPaid() {
    if (pendingSelected.length === 0) {
      Alert.alert("Nothing selected", "Select one or more pending commission lines.");
      return;
    }
    setMarking(true);
    try {
      const n = await markCommissionsPaid(pendingSelected);
      Alert.alert("Updated", `Marked ${n} line(s) as paid. Partners were notified in-app.`);
      setSelectedIds(new Set());
      await load();
    } catch (e) {
      Alert.alert(
        "Mark paid failed",
        e instanceof Error ? e.message : "Please try again."
      );
    } finally {
      setMarking(false);
    }
  }

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Commission payouts</Text>
        <Text style={styles.subtitle}>
          Search ledger lines, mark as paid (mock: in-app notification to each partner). Production
          would vault bank details and drive BACS from verified data.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={100}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search partner, client, order id…"
          placeholderTextColor={theme.colors.textMuted}
          style={styles.search}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </AnimatedEntrance>

      <AnimatedEntrance delay={130}>
        <View style={styles.tabRow}>
          {(
            [
              ["all", "All"],
              ["pending", "Pending"],
              ["paid", "Paid"],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setFilter(key)}
                activeOpacity={0.85}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance delay={160}>
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={selectAllVisiblePending}>
            <Text style={styles.secondaryBtnText}>Select pending (visible)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={clearSelection}>
            <Text style={styles.secondaryBtnText}>Clear</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.primaryBtn, (marking || pendingSelected.length === 0) && styles.primaryBtnDisabled]}
          onPress={() => void handleMarkPaid()}
          disabled={marking || pendingSelected.length === 0}
          activeOpacity={0.85}
        >
          {marking ? (
            <ActivityIndicator color={theme.colors.background} />
          ) : (
            <Text style={styles.primaryBtnText}>
              Mark paid ({pendingSelected.length})
            </Text>
          )}
        </TouchableOpacity>
      </AnimatedEntrance>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        filtered.map((row, index) => {
          const pending = isPending(row);
          const selected = selectedIds.has(row.id);
          return (
            <AnimatedEntrance key={row.id} delay={200 + index * 40}>
              <TouchableOpacity
                activeOpacity={pending ? 0.88 : 1}
                onPress={() => toggleRow(row.id)}
                disabled={!pending}
              >
                <Card
                  variant="elevated"
                  style={[styles.rowCard, selected && styles.rowCardSelected]}
                >
                  <View style={styles.rowTop}>
                    <View style={[styles.check, pending && selected && styles.checkOn]}>
                      {pending && selected ? <Text style={styles.checkMark}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.partnerName}>{row.partnerName}</Text>
                      <Text style={styles.clientName}>{row.clientName}</Text>
                    </View>
                    <View style={styles.amountCol}>
                      <Text style={styles.amount}>{formatGbp(row.partnerCommission)}</Text>
                      <Text style={pending ? styles.badgePending : styles.badgePaid}>
                        {pending ? "Pending" : "Paid"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.meta}>
                    {row.source} · {row.orderId}
                  </Text>
                  <Text style={styles.meta}>
                    Sold {new Date(row.createdAt).toLocaleString("en-GB")}
                    {!pending && row.paidAt
                      ? ` · Marked paid ${new Date(row.paidAt).toLocaleString("en-GB")}`
                      : ""}
                  </Text>
                  {!pending ? (
                    <Text style={styles.hint}>Tap disabled, already paid</Text>
                  ) : null}
                </Card>
              </TouchableOpacity>
            </AnimatedEntrance>
          );
        })
      )}

      {!loading && filtered.length === 0 ? (
        <Text style={styles.empty}>No lines match this filter or search.</Text>
      ) : null}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 2,
  },
  backBtn: {
    alignSelf: "flex-start",
    marginBottom: theme.spacing.sm,
  },
  backBtnText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    lineHeight: 20,
  },
  search: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
  },
  tabRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  tab: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 8,
    alignItems: "center",
  },
  tabActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.editorialWarmFill,
  },
  tabText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  tabTextActive: {
    color: theme.colors.primaryLight,
  },
  actionRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 9,
    alignItems: "center",
  },
  secondaryBtnText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  primaryBtn: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: theme.spacing.lg,
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  centered: {
    paddingVertical: theme.spacing.xxl,
    alignItems: "center",
  },
  rowCard: {
    marginBottom: theme.spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.border,
  },
  rowCardSelected: {
    borderLeftColor: theme.colors.primary,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  checkOn: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.accentMuted,
  },
  checkMark: {
    color: theme.colors.primaryLight,
    fontSize: 14,
    fontWeight: "800",
  },
  partnerName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  clientName: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  amountCol: {
    alignItems: "flex-end",
  },
  amount: {
    color: theme.colors.success,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  badgePending: {
    marginTop: 4,
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgePaid: {
    marginTop: 4,
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  hint: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontStyle: "italic",
  },
  empty: {
    color: theme.colors.textSecondary,
    textAlign: "center",
    marginTop: theme.spacing.lg,
  },
});
