import { useHeaderHeight } from "expo-router/react-navigation";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import { Alert, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { CoachRecruitModal } from "../../../components/CoachRecruitModal";
import { Card } from "../../../components/Card";
import { PressableScale } from "../../../components/PressableScale";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { formatGbp } from "../../../lib/currency";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type {
  CarePlan,
  PartnerCoachWorkspace,
  PartnerCommerceSummary,
  PartnerCommissionEntry,
  SessionUser,
} from "../../../lib/types";
import {
  getCarePlansForPartnerClient,
  getClientsByPartnerId,
  getPanelsForPartnerClient,
  getPartnerCoachWorkspace,
  getPartnerCommissionLedger,
  getPartnerCommissionSummary,
  getPartnerMetrics,
} from "../../../services/api";

type Metrics = {
  clientCount: number;
  totalPanels: number;
  totalRevenue: number;
  commissionEarned: number;
};

type QuickSalesTab = "recurring" | "single";
type TodoBucketId = "new_results" | "supplement_plans" | "retest_pending";
type TodoTarget = "results" | "supplement" | "retest";

type TodoItem = {
  id: string;
  clientId: string;
  clientName: string;
  panelId?: string;
  updatedAt: string;
  note: string;
  target: TodoTarget;
};

type TodoBucket = {
  id: TodoBucketId;
  title: string;
  subtitle: string;
  items: TodoItem[];
};

const DAY_MS = 1000 * 60 * 60 * 24;
const RETEST_DUE_DAYS = 80;
const QUARTERLY_NUDGE_DAYS = 90;
const DEFAULT_RETEST_REMINDER_OFFSETS = [14, 10, 7, 3, 1];

const RECRUIT_MODAL_NEVER_KEY = "imulab_coach_recruit_modal_never";
const RECRUIT_MODAL_SNOOZE_KEY = "imulab_coach_recruit_modal_snooze_until";
/** Show again after this many days if the coach taps “Remind me later”. */
const COACH_RECRUIT_SNOOZE_MS = 10 * DAY_MS;

async function shouldShowCoachRecruitModal(): Promise<boolean> {
  try {
    const never = await SecureStore.getItemAsync(RECRUIT_MODAL_NEVER_KEY);
    if (never === "1") return false;
    const untilIso = await SecureStore.getItemAsync(RECRUIT_MODAL_SNOOZE_KEY);
    if (untilIso) {
      const until = new Date(untilIso).getTime();
      if (Number.isFinite(until) && Date.now() < until) return false;
    }
  } catch {
    /* SecureStore can fail on web / sim edge cases, still allow prompt. */
  }
  return true;
}

async function snoozeCoachRecruitModal(): Promise<void> {
  try {
    const until = new Date(Date.now() + COACH_RECRUIT_SNOOZE_MS).toISOString();
    await SecureStore.setItemAsync(RECRUIT_MODAL_SNOOZE_KEY, until);
  } catch {
    /* ignore */
  }
}

async function dismissCoachRecruitModalForever(): Promise<void> {
  try {
    await SecureStore.setItemAsync(RECRUIT_MODAL_NEVER_KEY, "1");
  } catch {
    /* ignore */
  }
}

function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-GB");
}

function addDays(dateIso: string, days: number): Date {
  const next = new Date(dateIso);
  next.setDate(next.getDate() + days);
  return next;
}

function sumBy(
  entries: PartnerCommissionEntry[],
  getter: (entry: PartnerCommissionEntry) => number
): number {
  return Number(entries.reduce((sum, entry) => sum + getter(entry), 0).toFixed(2));
}

function getOpenSupplementNote(status: CarePlan["status"]): string {
  if (status === "client_countered") {
    return "Client requested changes to their supplement plan.";
  }
  if (status === "partner_updated") {
    return "Updated plan ready for final review and send.";
  }
  return "Draft supplement plan requires completion.";
}

function getActiveVersion(plan: CarePlan) {
  return plan.versions.find((version) => version.id === plan.activeVersionId) ?? plan.versions[0];
}

export default function PartnerDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const scrollTopPad = headerHeight + theme.spacing.sm;

  const [clients, setClients] = useState<SessionUser[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [commerce, setCommerce] = useState<PartnerCommerceSummary | null>(null);
  const [workspace, setWorkspace] = useState<PartnerCoachWorkspace | null>(null);
  const [ledger, setLedger] = useState<PartnerCommissionEntry[]>([]);
  const [todoBuckets, setTodoBuckets] = useState<TodoBucket[]>([]);
  const [expandedSalesTab, setExpandedSalesTab] = useState<QuickSalesTab | null>(null);
  const [expandedTodoBucket, setExpandedTodoBucket] = useState<TodoBucketId | null>(null);
  const [loading, setLoading] = useState(true);
  const [coachRecruitModalVisible, setCoachRecruitModalVisible] = useState(false);
  /** After “Don’t show again” on the recruit modal, we skip auto-popup + big teaser and show a slim entry instead. */
  const [coachRecruitDismissedForever, setCoachRecruitDismissedForever] = useState(false);

  useEffect(() => {
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }

      const [clientData, metricsData, workspaceData, commerceData, ledgerData] = await Promise.all([
        getClientsByPartnerId(user.id),
        getPartnerMetrics(user.id),
        getPartnerCoachWorkspace(user.id),
        getPartnerCommissionSummary(user.id),
        getPartnerCommissionLedger(user.id),
      ]);

      const nowMs = Date.now();
      const resultTasks: TodoItem[] = [];
      const supplementTasks: TodoItem[] = [];
      const retestTasks: TodoItem[] = [];

      const clientSnapshots = await Promise.all(
        clientData.map(async (client) => {
          const [plans, panels] = await Promise.all([
            getCarePlansForPartnerClient(user.id, client.id),
            getPanelsForPartnerClient(user.id, client.id),
          ]);

          const sortedPlans = plans
            .slice()
            .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
          const sortedPanels = panels
            .slice()
            .sort((left, right) => right.date.localeCompare(left.date));

          return {
            client,
            latestPlan: sortedPlans[0],
            openPlan: sortedPlans.find((plan) =>
              ["draft", "client_countered", "partner_updated"].includes(plan.status)
            ),
            latestPanel: sortedPanels[0],
          };
        })
      );

      for (const snapshot of clientSnapshots) {
        const { client, latestPlan, latestPanel, openPlan } = snapshot;

        if (latestPanel) {
          const panelTime = new Date(latestPanel.date).getTime();
          const lastPlanTime = latestPlan ? new Date(latestPlan.updatedAt).getTime() : 0;
          const hasFreshResults = !latestPlan || panelTime > lastPlanTime + DAY_MS * 2;

          if (hasFreshResults) {
            resultTasks.push({
              id: `results-${client.id}-${latestPanel.id}`,
              clientId: client.id,
              clientName: client.name,
              panelId: latestPanel.id,
              updatedAt: latestPanel.date,
              note: `${latestPanel.name} uploaded and ready for review.`,
              target: "results",
            });
          }
        }

        if (openPlan) {
          supplementTasks.push({
            id: `supplement-${client.id}-${openPlan.id}`,
            clientId: client.id,
            clientName: client.name,
            panelId: openPlan.panelId,
            updatedAt: openPlan.updatedAt,
            note: getOpenSupplementNote(openPlan.status),
            target: "supplement",
          });
        }

        const latestPlanVersion = latestPlan ? getActiveVersion(latestPlan) : null;
        const scheduledRetest = latestPlanVersion?.testRecommendations.find((entry) =>
          Boolean(entry.scheduledFor)
        );

        if (scheduledRetest?.scheduledFor) {
          const scheduledAtMs = new Date(`${scheduledRetest.scheduledFor}T00:00:00Z`).getTime();
          const remindersDisabled =
            Boolean(scheduledRetest.remindersDisabled) || Boolean(scheduledRetest.purchasedAt);

          if (!remindersDisabled) {
            const offsets =
              scheduledRetest.reminderOffsetsDays && scheduledRetest.reminderOffsetsDays.length
                ? scheduledRetest.reminderOffsetsDays
                : DEFAULT_RETEST_REMINDER_OFFSETS;
            const dueOffsets = offsets
              .filter((offsetDays) => {
                const reminderAt = scheduledAtMs - offsetDays * DAY_MS;
                return nowMs >= reminderAt && nowMs < scheduledAtMs;
              })
              .sort((left, right) => left - right);

            if (dueOffsets.length > 0) {
              retestTasks.push({
                id: `retest-reminder-${client.id}-${scheduledRetest.id}`,
                clientId: client.id,
                clientName: client.name,
                panelId: latestPanel?.id ?? latestPlan?.panelId,
                updatedAt: scheduledRetest.scheduledFor,
                note: `Retest reminder due (${dueOffsets[0]} day notice). ${scheduledRetest.name} is scheduled ${formatDate(
                  scheduledRetest.scheduledFor
                )}.`,
                target: "retest",
              });
            } else if (nowMs >= scheduledAtMs) {
              retestTasks.push({
                id: `retest-overdue-${client.id}-${scheduledRetest.id}`,
                clientId: client.id,
                clientName: client.name,
                panelId: latestPanel?.id ?? latestPlan?.panelId,
                updatedAt: scheduledRetest.scheduledFor,
                note: `Retest date reached for ${scheduledRetest.name}. Follow up with client completion status.`,
                target: "retest",
              });
            }
          }
        }

        const retestAnchor = latestPanel?.date ?? latestPlan?.updatedAt;
        if (retestAnchor) {
          const daysSinceAnchor = Math.floor((nowMs - new Date(retestAnchor).getTime()) / DAY_MS);
          if (daysSinceAnchor >= RETEST_DUE_DAYS && !scheduledRetest?.scheduledFor) {
            retestTasks.push({
              id: `retest-${client.id}-${retestAnchor}`,
              clientId: client.id,
              clientName: client.name,
              panelId: latestPanel?.id ?? latestPlan?.panelId,
              updatedAt: retestAnchor,
              note: `Quarterly retest nudge due (${daysSinceAnchor} days since last result update).`,
              target: "retest",
            });
          }
        }
      }

      const nextBuckets: TodoBucket[] = [
        {
          id: "new_results",
          title: "New Results",
          subtitle: "Clients who sent fresh blood test results",
          items: resultTasks.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
        },
        {
          id: "supplement_plans",
          title: "Supplement Plans",
          subtitle: "Plans that need partner updates or sending",
          items: supplementTasks.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
        },
        {
          id: "retest_pending",
          title: "Retest Pending",
          subtitle: "Quarterly nudges for trend continuity",
          items: retestTasks.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
        },
      ];

      setClients(clientData);
      setMetrics(metricsData);
      setWorkspace(workspaceData);
      setCommerce(commerceData);
      setLedger(ledgerData);
      setTodoBuckets(nextBuckets);
      setExpandedTodoBucket(nextBuckets.find((bucket) => bucket.items.length > 0)?.id ?? null);
      setLoading(false);
    }

    load();
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const never = await SecureStore.getItemAsync(RECRUIT_MODAL_NEVER_KEY);
        if (!cancelled) setCoachRecruitDismissedForever(never === "1");
      } catch {
        /* SecureStore unavailable */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (loading || !user?.inviteCode || !workspace) return;
    const kind = workspace.profile.partnerKind ?? "coach";
    if (kind === "gym") return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    void (async () => {
      const show = await shouldShowCoachRecruitModal();
      if (cancelled || !show) return;
      timer = setTimeout(() => setCoachRecruitModalVisible(true), 700);
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [loading, user?.inviteCode, user?.id, workspace]);

  const clientNameById = useMemo(
    () => Object.fromEntries(clients.map((client) => [client.id, client.name])),
    [clients]
  );

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-GB", {
        month: "long",
        year: "numeric",
      }).format(new Date()),
    []
  );

  const monthKey = useMemo(() => new Date().toISOString().slice(0, 7), []);

  const monthLedger = useMemo(
    () => ledger.filter((entry) => entry.createdAt.startsWith(monthKey)),
    [ledger, monthKey]
  );

  const recurringSales = useMemo(
    () => ledger.filter((entry) => entry.purchaseMode === "subscription"),
    [ledger]
  );

  const singleSales = useMemo(
    () => ledger.filter((entry) => entry.purchaseMode !== "subscription"),
    [ledger]
  );

  const monthRecurring = useMemo(
    () => monthLedger.filter((entry) => entry.purchaseMode === "subscription"),
    [monthLedger]
  );

  const monthSingle = useMemo(
    () => monthLedger.filter((entry) => entry.purchaseMode !== "subscription"),
    [monthLedger]
  );

  const monthCommissionTotal = useMemo(() => sumBy(monthLedger, (entry) => entry.partnerCommission), [monthLedger]);
  const monthRecurringCommission = useMemo(
    () => sumBy(monthRecurring, (entry) => entry.partnerCommission),
    [monthRecurring]
  );
  const monthSingleCommission = useMemo(
    () => sumBy(monthSingle, (entry) => entry.partnerCommission),
    [monthSingle]
  );

  const recurringMembers = useMemo(() => {
    const byClient = new Map<
      string,
      {
        clientId: string;
        clientName: string;
        purchases: number;
        revenue: number;
        commission: number;
      }
    >();

    for (const entry of recurringSales) {
      const existing = byClient.get(entry.clientId);
      const clientName = clientNameById[entry.clientId] ?? `Client ${entry.clientId}`;
      if (!existing) {
        byClient.set(entry.clientId, {
          clientId: entry.clientId,
          clientName,
          purchases: 1,
          revenue: entry.grossRevenue,
          commission: entry.partnerCommission,
        });
        continue;
      }
      existing.purchases += 1;
      existing.revenue = Number((existing.revenue + entry.grossRevenue).toFixed(2));
      existing.commission = Number((existing.commission + entry.partnerCommission).toFixed(2));
    }

    return Array.from(byClient.values()).sort((left, right) => right.commission - left.commission);
  }, [clientNameById, recurringSales]);

  const singleSaleRows = useMemo(
    () =>
      singleSales
        .slice()
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map((entry) => {
          const nextQuarterlyNudgeDate = addDays(entry.createdAt, QUARTERLY_NUDGE_DAYS);
          const isNudgeDue = nextQuarterlyNudgeDate.getTime() <= Date.now();
          return {
            ...entry,
            clientName: clientNameById[entry.clientId] ?? `Client ${entry.clientId}`,
            nextQuarterlyNudgeDate,
            isNudgeDue,
          };
        }),
    [clientNameById, singleSales]
  );

  const dueQuarterlyAlerts = useMemo(
    () => singleSaleRows.filter((entry) => entry.isNudgeDue).length,
    [singleSaleRows]
  );

  const supplementPlanRevenue = commerce?.grossRevenue ?? 0;
  const supplementPlanCommission = commerce?.partnerCommissionTotal ?? 0;
  const recurringSubscriptionRevenue = sumBy(recurringSales, (entry) => entry.grossRevenue);

  const totalPendingTodos = useMemo(
    () => todoBuckets.reduce((count, bucket) => count + bucket.items.length, 0),
    [todoBuckets]
  );

  const recentClientsForDisplay = useMemo(() => clients.slice(0, 5), [clients]);

  function toggleSalesTab(tab: QuickSalesTab) {
    setExpandedSalesTab((previous) => (previous === tab ? null : tab));
  }

  function toggleTodoBucket(bucketId: TodoBucketId) {
    setExpandedTodoBucket((previous) => (previous === bucketId ? null : bucketId));
  }

  async function shareCoachInviteCode(code: string) {
    const message = `I'm building my practice on IMULAB. Sign up as a coach with my invite code ${code}, we can both earn through the coach referral programme.`;
    try {
      await Share.share({ message, title: "Invite a coach to IMULAB" });
    } catch {
      Alert.alert("Your invite code", code);
    }
  }

  async function handleRecruitRemindLater() {
    await snoozeCoachRecruitModal();
    setCoachRecruitModalVisible(false);
  }

  async function handleRecruitNever() {
    await dismissCoachRecruitModalForever();
    setCoachRecruitDismissedForever(true);
    setCoachRecruitModalVisible(false);
  }

  function openTodoItem(item: TodoItem) {
    if (item.target === "results") {
      router.push({
        pathname: "/(protected)/(partner)/clients/client-results",
        params: { clientId: item.clientId, clientName: item.clientName },
      });
      return;
    }

    if (item.target === "retest") {
      router.push("/(protected)/(partner)/retest-alerts");
      return;
    }

    router.push({
      pathname: "/(protected)/(partner)/clients/recommend-plan",
      params: {
        clientId: item.clientId,
        clientName: item.clientName,
        ...(item.panelId ? { panelId: item.panelId } : {}),
      },
    });
  }

  if (loading) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{
          paddingTop: scrollTopPad,
          paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl,
        }}
      >
        <View style={styles.loadingHeader}>
          <SkeletonBlock width={210} height={24} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="82%" height={13} />
        </View>

        <Card variant="elevated" style={styles.metricsCard}>
          {Array.from({ length: 5 }).map((_, index) => (
            <View key={`metric-skeleton-${index}`} style={styles.metricRow}>
              <SkeletonBlock width={120} height={12} />
              <SkeletonBlock width={56} height={14} />
            </View>
          ))}
        </Card>

        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={`client-skeleton-${index}`} style={styles.clientCard}>
            <SkeletonBlock width="55%" height={15} style={{ marginBottom: 10 }} />
            <SkeletonBlock width={140} height={12} />
          </Card>
        ))}
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{
        paddingTop: scrollTopPad,
        paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl,
      }}
    >
      <AnimatedEntrance delay={24}>
        <View style={styles.dashboardIntro}>
          <View style={styles.dashboardIntroRule} />
          <Text style={styles.title}>Partner Dashboard</Text>
          <Text style={styles.subtitle}>Keep execution clear and outcomes moving.</Text>
        </View>
      </AnimatedEntrance>

      {workspace && (workspace.profile.partnerKind ?? "coach") !== "gym" && coachRecruitDismissedForever ? (
        <AnimatedEntrance delay={30}>
          <TouchableOpacity
            style={styles.inviteCoachBar}
            onPress={() => setCoachRecruitModalVisible(true)}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Invite another coach, earn more referral programme"
          >
            <View style={styles.inviteCoachBarLeft}>
              <View style={styles.inviteCoachIconWrap}>
                <Ionicons name="person-add-outline" size={20} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.inviteCoachBarTitle}>Invite another coach</Text>
                <Text style={styles.inviteCoachBarHint}>
                  Earn more · 3% without Pro · +£50 extra on yearly Pro
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </AnimatedEntrance>
      ) : null}

      {workspace ? (
        <AnimatedEntrance delay={45}>
          <Card style={styles.welcomeCard}>
            <View style={styles.welcomeRow}>
              <Image
                source={{ uri: workspace.profile.photoUrl }}
                style={styles.welcomeAvatar}
                contentFit="cover"
              />
              <View style={styles.welcomeMeta}>
                <Text style={styles.welcomeTitle}>Welcome, {workspace.profile.displayName}</Text>
                <Text style={styles.welcomeRole}>{workspace.profile.roleTitle}</Text>
                {workspace.profile.companyName ? (
                  <Text style={styles.welcomeCompany}>{workspace.profile.companyName}</Text>
                ) : null}
              </View>
            </View>
            <Text style={styles.welcomeHint}>Edit profile details in Settings.</Text>
            {(workspace.profile.partnerKind ?? "coach") !== "gym" && !coachRecruitDismissedForever ? (
              <TouchableOpacity
                style={styles.recruitTeaser}
                onPress={() => setCoachRecruitModalVisible(true)}
                activeOpacity={0.88}
              >
                <Image
                  source={{
                    uri: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&w=240&q=70",
                  }}
                  style={styles.recruitTeaserThumb}
                  contentFit="cover"
                />
                <View style={styles.recruitTeaserCopy}>
                  <Text style={styles.recruitTeaserKicker}>Earn more</Text>
                  <Text style={styles.recruitTeaserTitle}>Invite another coach</Text>
                  <Text style={styles.recruitTeaserSub}>
                    3% on their blood tests for 12 months, no Pro needed · +£50 add-on if they pick yearly Pro
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={theme.colors.primary} style={styles.recruitTeaserChevron} />
              </TouchableOpacity>
            ) : null}
          </Card>
        </AnimatedEntrance>
      ) : null}

      <AnimatedEntrance delay={62}>
        <Card variant="elevated" style={styles.metricsCard}>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Linked Clients</Text>
            <Text style={styles.metricValue}>{metrics?.clientCount ?? 0}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Panels Sold</Text>
            <Text style={styles.metricValue}>{metrics?.totalPanels ?? 0}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Blood Test Revenue</Text>
            <Text style={styles.metricValue}>{formatGbp(metrics?.totalRevenue ?? 0)}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Blood Test Commission</Text>
            <Text style={styles.metricValueAccent}>{formatGbp(metrics?.commissionEarned ?? 0)}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Supplement Plan Revenue</Text>
            <Text style={styles.metricValue}>{formatGbp(supplementPlanRevenue)}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Supplement Plan Commission</Text>
            <Text style={styles.metricValueAccent}>{formatGbp(supplementPlanCommission)}</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Recurring Subscription Revenue</Text>
            <Text style={styles.metricValue}>{formatGbp(recurringSubscriptionRevenue)}</Text>
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={86}>
        <Card style={styles.quickViewCard}>
          <View style={styles.quickViewHeader}>
            <Text style={styles.sectionTitle}>Quick View</Text>
            <Text style={styles.quickViewMonth}>{monthLabel}</Text>
          </View>
          <Text style={styles.quickViewMonthCommission}>
            Commission this month: {formatGbp(monthCommissionTotal)}
          </Text>

          <View style={styles.quickViewGrid}>
            <TouchableOpacity
              style={[
                styles.quickViewTile,
                expandedSalesTab === "recurring" && styles.quickViewTileActive,
              ]}
              onPress={() => toggleSalesTab("recurring")}
              activeOpacity={0.85}
            >
              <Text style={styles.quickViewTileLabel}>Recurring</Text>
              <Text style={styles.quickViewTileValue}>{formatGbp(monthRecurringCommission)}</Text>
              <Text style={styles.quickViewTileMeta}>{monthRecurring.length} sales this month</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickViewTile, expandedSalesTab === "single" && styles.quickViewTileActive]}
              onPress={() => toggleSalesTab("single")}
              activeOpacity={0.85}
            >
              <Text style={styles.quickViewTileLabel}>Single Sale</Text>
              <Text style={styles.quickViewTileValue}>{formatGbp(monthSingleCommission)}</Text>
              <Text style={styles.quickViewTileMeta}>{monthSingle.length} sales this month</Text>
            </TouchableOpacity>
          </View>

          {expandedSalesTab === "recurring" ? (
            <View style={styles.quickDetailBlock}>
              <Text style={styles.quickDetailTitle}>Recurring Members</Text>
              <Text style={styles.quickDetailHint}>
                {recurringMembers.length} members · {formatGbp(sumBy(recurringSales, (entry) => entry.grossRevenue))}
                {" "}
                recurring revenue · {formatGbp(sumBy(recurringSales, (entry) => entry.partnerCommission))} earned
              </Text>
              {recurringMembers.length === 0 ? (
                <Text style={styles.quickDetailEmpty}>No recurring memberships recorded yet.</Text>
              ) : (
                recurringMembers.map((member) => (
                  <View key={`member-${member.clientId}`} style={styles.quickDetailRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.quickDetailRowTitle}>{member.clientName}</Text>
                      <Text style={styles.quickDetailRowMeta}>{member.purchases} recurring purchases</Text>
                    </View>
                    <Text style={styles.quickDetailRowValue}>{formatGbp(member.commission)}</Text>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {expandedSalesTab === "single" ? (
            <View style={styles.quickDetailBlock}>
              <Text style={styles.quickDetailTitle}>Single Sale Breakdown</Text>
              <Text style={styles.quickDetailHint}>
                Quarterly retest alerts due now: {dueQuarterlyAlerts}
              </Text>
              {singleSaleRows.length === 0 ? (
                <Text style={styles.quickDetailEmpty}>No single-sale orders yet.</Text>
              ) : (
                singleSaleRows.map((entry) => (
                  <View key={entry.id} style={styles.quickDetailRowStacked}>
                    <View style={styles.quickDetailRowTop}>
                      <Text style={styles.quickDetailRowTitle}>{entry.clientName}</Text>
                      <Text style={styles.quickDetailRowValue}>{formatGbp(entry.partnerCommission)}</Text>
                    </View>
                    <Text style={styles.quickDetailRowMeta}>
                      Sold {formatDate(entry.createdAt)} · Gross {formatGbp(entry.grossRevenue)}
                    </Text>
                    <Text
                      style={entry.isNudgeDue ? styles.alertTextDue : styles.alertTextFuture}
                    >
                      {entry.isNudgeDue
                        ? "Quarterly retest alert due for partner + client"
                        : `Quarterly retest alert scheduled ${entry.nextQuarterlyNudgeDate.toLocaleDateString("en-GB")}`}
                    </Text>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={108}>
        <Card style={styles.todoCard}>
          <View style={styles.clientHeader}>
            <Text style={styles.sectionTitle}>To Do List</Text>
            <Text style={styles.queueCount}>{totalPendingTodos} pending</Text>
          </View>

          {totalPendingTodos === 0 ? (
            <Text style={styles.bucketEmpty}>No pending tasks.</Text>
          ) : null}

          {todoBuckets.map((bucket) => {
            const isExpanded = expandedTodoBucket === bucket.id;
            return (
              <View key={bucket.id} style={styles.bucketBlock}>
                <TouchableOpacity
                  style={styles.bucketHeader}
                  onPress={() => toggleTodoBucket(bucket.id)}
                  activeOpacity={0.85}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bucketTitle}>{bucket.title}</Text>
                    <Text style={styles.bucketSubtitle}>{bucket.subtitle}</Text>
                  </View>
                  <View style={styles.bucketBadgeWrap}>
                    <Text style={styles.bucketCount}>{bucket.items.length}</Text>
                    <Text style={styles.bucketToggle}>{isExpanded ? "Hide" : "Open"}</Text>
                  </View>
                </TouchableOpacity>

                {isExpanded ? (
                  <View style={styles.bucketItemsWrap}>
                    {bucket.items.length === 0 ? (
                      <Text style={styles.bucketEmpty}>No pending items in this queue.</Text>
                    ) : (
                      bucket.items.map((item) => (
                        <View key={item.id} style={styles.todoItemRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.todoItemClient}>{item.clientName}</Text>
                            <Text style={styles.todoItemNote}>{item.note}</Text>
                            <Text style={styles.todoItemMeta}>Updated {formatDate(item.updatedAt)}</Text>
                          </View>
                          <TouchableOpacity
                            style={styles.taskBtn}
                            onPress={() => openTodoItem(item)}
                            activeOpacity={0.85}
                          >
                            <Text style={styles.taskBtnText}>Open</Text>
                          </TouchableOpacity>
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={130}>
        <View style={styles.clientHeader}>
          <Text style={styles.sectionTitle}>Recent Clients</Text>
          <TouchableOpacity
            onPress={() => router.push("/(protected)/(partner)/clients")}
            activeOpacity={0.85}
          >
            <Text style={styles.viewAll}>View all</Text>
          </TouchableOpacity>
        </View>
      </AnimatedEntrance>

      {recentClientsForDisplay.length === 0 ? (
        <AnimatedEntrance delay={150}>
          <Card style={styles.clientCard}>
            <Text style={styles.clientName}>No clients yet</Text>
            <Text style={styles.clientEmail}>Linked clients will appear here.</Text>
          </Card>
        </AnimatedEntrance>
      ) : recentClientsForDisplay.map((client, index) => (
        <AnimatedEntrance key={client.id} delay={150 + index * 70}>
          <PressableScale
            onPress={() =>
              router.push({
                pathname: "/(protected)/(partner)/clients/client-results",
                params: { clientId: client.id, clientName: client.name },
              })
            }
          >
            <Card style={styles.clientCard}>
              <Text style={styles.clientName}>{client.name}</Text>
              <Text style={styles.clientEmail}>{client.email}</Text>
            </Card>
          </PressableScale>
        </AnimatedEntrance>
      ))}

      <CoachRecruitModal
        visible={coachRecruitModalVisible}
        inviteCode={user?.inviteCode}
        onClose={() => setCoachRecruitModalVisible(false)}
        onShareInvite={() => user?.inviteCode && void shareCoachInviteCode(user.inviteCode)}
        onOpenSettings={() => {
          setCoachRecruitModalVisible(false);
          router.push("/(protected)/(partner)/settings");
        }}
        onRemindLater={() => void handleRecruitRemindLater()}
        onNeverShowAgain={() => void handleRecruitNever()}
      />
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  loadingHeader: {
    marginBottom: theme.spacing.xl,
  },
  dashboardIntro: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.editorialGlassBorder,
    backgroundColor: theme.colors.editorialGlassFill,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    paddingHorizontal: theme.layout.cardPadding,
    marginBottom: theme.spacing.lg,
  },
  dashboardIntroRule: {
    alignSelf: "flex-start",
    width: 36,
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.colors.primary,
    opacity: 0.85,
    marginBottom: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: 0,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: 0,
    lineHeight: 22,
  },
  inviteCoachBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
  },
  inviteCoachBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    flex: 1,
    minWidth: 0,
  },
  inviteCoachIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(212,188,98,0.12)",
    borderWidth: 1,
    borderColor: "rgba(212,188,98,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  inviteCoachBarTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  inviteCoachBarHint: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  welcomeCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: "rgba(18, 18, 18, 0.92)",
  },
  welcomeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  welcomeAvatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
  },
  welcomeMeta: {
    flex: 1,
  },
  welcomeTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  welcomeRole: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  welcomeCompany: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
  },
  welcomeHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
  },
  recruitTeaser: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingRight: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: "rgba(212,188,98,0.08)",
    overflow: "hidden",
  },
  recruitTeaserThumb: {
    width: 72,
    height: 72,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceDark,
  },
  recruitTeaserCopy: {
    flex: 1,
    minWidth: 0,
  },
  recruitTeaserKicker: {
    color: theme.editorial.kickerColor,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
  },
  recruitTeaserTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    marginTop: 2,
  },
  recruitTeaserSub: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },
  recruitTeaserChevron: {
    opacity: 0.85,
  },
  metricsCard: {
    marginBottom: theme.spacing.lg,
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.sm,
  },
  metricLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  metricValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  metricValueAccent: {
    color: theme.colors.success,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  quickViewCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: "rgba(16, 16, 16, 0.94)",
  },
  quickViewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
  },
  quickViewMonth: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  quickViewMonthCommission: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.sm,
  },
  quickViewGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  quickViewTile: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  quickViewTileActive: {
    borderColor: "rgba(197, 166, 117, 0.58)",
    backgroundColor: "rgba(197, 166, 117, 0.12)",
  },
  quickViewTileLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.45,
  },
  quickViewTileValue: {
    marginTop: 2,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  quickViewTileMeta: {
    marginTop: 2,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
  quickDetailBlock: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: "rgba(255,255,255,0.02)",
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  quickDetailTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  quickDetailHint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  quickDetailEmpty: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  quickDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    paddingTop: theme.spacing.sm,
  },
  quickDetailRowStacked: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    paddingTop: theme.spacing.sm,
    gap: 3,
  },
  quickDetailRowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  quickDetailRowTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  quickDetailRowMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  quickDetailRowValue: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  alertTextDue: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  alertTextFuture: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  todoCard: {
    marginBottom: theme.spacing.lg,
  },
  clientHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "700",
  },
  queueCount: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  bucketBlock: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    paddingTop: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  bucketHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  bucketTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  bucketSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  bucketBadgeWrap: {
    alignItems: "flex-end",
    minWidth: 56,
  },
  bucketCount: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
  },
  bucketToggle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  bucketItemsWrap: {
    marginTop: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  bucketEmpty: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    paddingVertical: 4,
  },
  todoItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.sm,
  },
  todoItemClient: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  todoItemNote: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: 2,
  },
  todoItemMeta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
  },
  taskBtn: {
    borderRadius: theme.borderRadius.md,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: theme.colors.editorialGlassFill,
    borderWidth: 1,
    borderColor: theme.colors.editorialGlassBorder,
  },
  taskBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  viewAll: {
    color: theme.colors.primary,
    fontWeight: "700",
  },
  clientCard: {
    marginBottom: theme.spacing.md,
  },
  clientName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  clientEmail: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
  },
});
