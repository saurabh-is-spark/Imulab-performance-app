import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { AuditTimeline } from "../../../components/AuditTimeline";
import { Card } from "../../../components/Card";
import { EditorialPillTabs } from "../../../components/EditorialPillTabs";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../components/SkeletonBlock";
import { formatGbp } from "../../../lib/currency";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type {
  AuditEvent,
  PartnerCoachWorkspace,
  PartnerKind,
  PartnerNotification,
  PartnerSubscriptionPlan,
  PartnerSubscriptionPlanId,
  SessionUser,
} from "../../../lib/types";
import {
  getAuditEventsForPartnerClient,
  getClientsByPartnerId,
  getPartnerCoachWorkspace,
  getPartnerNotifications,
  markPartnerNotificationsRead,
  updatePartnerCoachProfile,
  updatePartnerPayoutBankDetails,
  updatePartnerSubscriptionPlan,
} from "../../../services/api";

export default function PartnerSettings() {
  const { user, signOut, updateSessionUser } = useAuth();
  const router = useRouter();
  const [workspace, setWorkspace] = useState<PartnerCoachWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingPlanId, setUpdatingPlanId] = useState<PartnerSubscriptionPlanId | null>(
    null
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    displayName: "",
    roleTitle: "",
    companyName: "",
    businessAddress: "",
    mapSearchQuery: "",
    onlineCoursesUrl: "",
    discountPercent: "",
    bio: "",
    photoUrl: "",
    partnerKind: "coach" as PartnerKind,
  });
  const [clients, setClients] = useState<SessionUser[]>([]);
  const [selectedAuditClientId, setSelectedAuditClientId] = useState("");
  const [clientAuditEvents, setClientAuditEvents] = useState<AuditEvent[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [notifications, setNotifications] = useState<PartnerNotification[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [bankForm, setBankForm] = useState({
    accountHolderName: "",
    sortCode: "",
    accountNumber: "",
    iban: "",
    bankName: "",
  });

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "partner") {
        setWorkspace(null);
        setLoading(false);
        return;
      }
      const data = await getPartnerCoachWorkspace(user.id);
      setWorkspace(data);
      setLoading(false);
    }
    load();
  }, [user]);

  useEffect(() => {
    if (!workspace) return;
    setProfileForm({
      displayName: workspace.profile.displayName,
      roleTitle: workspace.profile.roleTitle,
      companyName: workspace.profile.companyName ?? "",
      businessAddress: workspace.profile.businessAddress ?? "",
      mapSearchQuery: workspace.profile.mapSearchQuery ?? "",
      onlineCoursesUrl: workspace.profile.onlineCoursesUrl ?? "",
      discountPercent:
        typeof workspace.profile.discountPercent === "number"
          ? String(workspace.profile.discountPercent)
          : "",
      bio: workspace.profile.bio,
      photoUrl: workspace.profile.photoUrl,
      partnerKind: workspace.profile.partnerKind ?? "coach",
    });
    const b = workspace.profile.payoutBankDetails;
    setBankForm({
      accountHolderName: b?.accountHolderName ?? "",
      sortCode: b?.sortCode ?? "",
      accountNumber: b?.accountNumber ?? "",
      iban: b?.iban ?? "",
      bankName: b?.bankName ?? "",
    });
  }, [workspace]);

  useEffect(() => {
    async function loadNotifs() {
      if (!user || user.role !== "partner") {
        setNotifications([]);
        return;
      }
      setLoadingNotifications(true);
      try {
        const list = await getPartnerNotifications(user.id);
        setNotifications(list);
      } finally {
        setLoadingNotifications(false);
      }
    }
    void loadNotifs();
  }, [user]);

  useEffect(() => {
    async function loadClients() {
      if (!user || user.role !== "partner") return;
      const linkedClients = await getClientsByPartnerId(user.id);
      setClients(linkedClients);
    }
    loadClients();
  }, [user]);

  useEffect(() => {
    if (!selectedAuditClientId && clients.length) {
      setSelectedAuditClientId(clients[0].id);
    }
  }, [clients, selectedAuditClientId]);

  useEffect(() => {
    async function loadAuditTrail() {
      if (!user || user.role !== "partner" || !selectedAuditClientId) {
        setClientAuditEvents([]);
        return;
      }
      setLoadingAudit(true);
      try {
        const events = await getAuditEventsForPartnerClient(user.id, selectedAuditClientId);
        setClientAuditEvents(events);
      } finally {
        setLoadingAudit(false);
      }
    }
    loadAuditTrail();
  }, [selectedAuditClientId, user]);

  const activePlan = useMemo<PartnerSubscriptionPlan | null>(() => {
    if (!workspace) return null;
    return workspace.plans.find((plan) => plan.id === workspace.subscription.planId) ?? null;
  }, [workspace]);

  async function refreshWorkspace() {
    if (!user) return;
    const fresh = await getPartnerCoachWorkspace(user.id);
    setWorkspace(fresh);
  }

  async function refreshNotifications() {
    if (!user || user.role !== "partner") return;
    setLoadingNotifications(true);
    try {
      const list = await getPartnerNotifications(user.id);
      setNotifications(list);
    } finally {
      setLoadingNotifications(false);
    }
  }

  async function handleSaveBankDetails() {
    if (!user || user.role !== "partner") return;
    setSavingBank(true);
    try {
      await updatePartnerPayoutBankDetails(user.id, {
        accountHolderName: bankForm.accountHolderName,
        sortCode: bankForm.sortCode,
        accountNumber: bankForm.accountNumber,
        iban: bankForm.iban,
        bankName: bankForm.bankName,
      });
      await refreshWorkspace();
      Alert.alert(
        "Saved",
        "Bank details stored for this demo only. Production must use a PCI/PSP vault and verified payouts."
      );
    } catch (error) {
      Alert.alert(
        "Save failed",
        error instanceof Error ? error.message : "Unable to save bank details."
      );
    } finally {
      setSavingBank(false);
    }
  }

  async function handleMarkNotificationsRead(ids: string[]) {
    if (!user || user.role !== "partner" || ids.length === 0) return;
    try {
      await markPartnerNotificationsRead(user.id, ids);
      await refreshNotifications();
    } catch (error) {
      Alert.alert(
        "Update failed",
        error instanceof Error ? error.message : "Could not mark notifications read."
      );
    }
  }

  async function handlePlanSelect(planId: PartnerSubscriptionPlanId) {
    if (!user) return;
    setUpdatingPlanId(planId);
    try {
      await updatePartnerSubscriptionPlan(user.id, planId);
      await refreshWorkspace();
    } catch (error) {
      Alert.alert(
        "Subscription update failed",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setUpdatingPlanId(null);
    }
  }

  function setProfileField(
    key: keyof typeof profileForm,
    value: string
  ) {
    setProfileForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSaveCoachProfile() {
    if (!user || user.role !== "partner") return;
    setSavingProfile(true);
    try {
      const parsedDiscount = Number(profileForm.discountPercent);
      await updatePartnerCoachProfile(user.id, {
        displayName: profileForm.displayName,
        roleTitle: profileForm.roleTitle,
        companyName: profileForm.companyName,
        businessAddress: profileForm.businessAddress,
        mapSearchQuery: profileForm.mapSearchQuery,
        onlineCoursesUrl: profileForm.onlineCoursesUrl,
        bio: profileForm.bio,
        photoUrl: profileForm.photoUrl,
        discountPercent: Number.isFinite(parsedDiscount) ? parsedDiscount : undefined,
        partnerKind: profileForm.partnerKind,
      });
      await refreshWorkspace();
      await updateSessionUser({ partnerKind: profileForm.partnerKind });
      Alert.alert("Saved", "Coach profile updated.");
    } catch (error) {
      Alert.alert(
        "Save failed",
        error instanceof Error ? error.message : "Unable to update coach profile."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function openExternalLink(url: string, label: string) {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert("Link unavailable", `${label} cannot be opened on this device.`);
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert("Link unavailable", `${label} cannot be opened right now.`);
    }
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl }}
    >
      <AnimatedEntrance>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>Account details, invite code, and session access.</Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={100}>
        <Card variant="elevated" style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Account</Text>
            <Text style={styles.value}>{user?.name ?? "-"}</Text>
            <Text style={styles.valueSmall}>{user?.email ?? "-"}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Invite code</Text>
            <Text style={styles.inviteCode}>{user?.inviteCode ?? "-"}</Text>
            <Text style={styles.valueSmall}>
              Client discount: {workspace?.profile.discountPercent ?? 0}% off
            </Text>
          </View>
        </Card>
      </AnimatedEntrance>

      {loading ? (
        <AnimatedEntrance delay={130}>
          <Card style={styles.card}>
            <SkeletonBlock width="55%" height={16} style={{ marginBottom: theme.spacing.sm }} />
            <SkeletonBlock width="100%" height={12} style={{ marginBottom: theme.spacing.xs }} />
            <SkeletonBlock width="90%" height={12} />
          </Card>
        </AnimatedEntrance>
      ) : workspace ? (
        <>
          <AnimatedEntrance delay={130}>
            <Card variant="elevated" style={styles.card}>
              <Text style={styles.sectionTitle}>Coach Profile</Text>
              <View style={styles.profileRow}>
                <Image source={{ uri: workspace.profile.photoUrl }} style={styles.avatar} />
                <View style={styles.profileMeta}>
                  <Text style={styles.profileName}>{workspace.profile.displayName}</Text>
                  <Text style={styles.profileRole}>{workspace.profile.roleTitle}</Text>
                  {workspace.profile.companyName ? (
                    <Text style={styles.profileCompany}>{workspace.profile.companyName}</Text>
                  ) : null}
                </View>
              </View>
              <Text style={styles.bio}>{workspace.profile.bio}</Text>
              <View style={styles.chipWrap}>
                {workspace.profile.specialties.map((specialty) => (
                  <View key={specialty} style={styles.specialtyChip}>
                    <Text style={styles.specialtyChipText}>{specialty}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.socialRow}>
                {workspace.profile.socialLinks.instagram ? (
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() =>
                      openExternalLink(workspace.profile.socialLinks.instagram!, "Instagram")
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.socialBtnText}>Instagram</Text>
                  </TouchableOpacity>
                ) : null}
                {workspace.profile.socialLinks.tiktok ? (
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() =>
                      openExternalLink(workspace.profile.socialLinks.tiktok!, "TikTok")
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.socialBtnText}>TikTok</Text>
                  </TouchableOpacity>
                ) : null}
                {workspace.profile.socialLinks.youtube ? (
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() =>
                      openExternalLink(workspace.profile.socialLinks.youtube!, "YouTube")
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.socialBtnText}>YouTube</Text>
                  </TouchableOpacity>
                ) : null}
                {workspace.profile.socialLinks.website ? (
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() =>
                      openExternalLink(workspace.profile.socialLinks.website!, "Website")
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.socialBtnText}>Website</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={150}>
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Edit Profile Details</Text>
              <TextInput
                value={profileForm.displayName}
                onChangeText={(value) => setProfileField("displayName", value)}
                style={styles.input}
                placeholder="Display name"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={profileForm.roleTitle}
                onChangeText={(value) => setProfileField("roleTitle", value)}
                style={styles.input}
                placeholder="Job title"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={profileForm.companyName}
                onChangeText={(value) => setProfileField("companyName", value)}
                style={styles.input}
                placeholder="Company"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={profileForm.businessAddress}
                onChangeText={(value) => setProfileField("businessAddress", value)}
                style={styles.input}
                placeholder="Address"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={profileForm.mapSearchQuery}
                onChangeText={(value) => setProfileField("mapSearchQuery", value)}
                style={styles.input}
                placeholder="Map search query"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={profileForm.onlineCoursesUrl}
                onChangeText={(value) => setProfileField("onlineCoursesUrl", value)}
                style={styles.input}
                placeholder="Online courses URL"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="none"
              />
              <TextInput
                value={profileForm.discountPercent}
                onChangeText={(value) => setProfileField("discountPercent", value)}
                style={styles.input}
                placeholder="Client discount % (0-10)"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="number-pad"
              />

              <Text style={styles.valueSmall}>
                How you appear in the client directory. Gym partners default to linked plans without shared labs until
                the member widens consent.
              </Text>
              <EditorialPillTabs
                kicker="Partner type"
                style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }}
                value={profileForm.partnerKind}
                onChange={(next) => setProfileForm((prev) => ({ ...prev, partnerKind: next }))}
                tabs={[
                  { value: "coach", label: "Coach" },
                  { value: "gym", label: "Gym" },
                  { value: "clinic", label: "Clinic" },
                ]}
              />

              <TextInput
                value={profileForm.photoUrl}
                onChangeText={(value) => setProfileField("photoUrl", value)}
                style={styles.input}
                placeholder="Photo URL"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="none"
              />
              <TextInput
                value={profileForm.bio}
                onChangeText={(value) => setProfileField("bio", value)}
                style={[styles.input, styles.textArea]}
                placeholder="Bio (optional)"
                placeholderTextColor={theme.colors.textMuted}
                multiline
              />

              <View style={styles.inlineActionRow}>
                <TouchableOpacity
                  style={styles.inlineActionBtn}
                  onPress={() => {
                    const query = profileForm.mapSearchQuery || profileForm.businessAddress;
                    if (!query.trim()) {
                      Alert.alert("Missing location", "Add a map query or address first.");
                      return;
                    }
                    void openExternalLink(
                      `https://maps.google.com/?q=${encodeURIComponent(query)}`,
                      "Map search"
                    );
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.inlineActionBtnText}>Open Map</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.inlineActionBtn}
                  onPress={() => {
                    if (!profileForm.onlineCoursesUrl.trim()) {
                      Alert.alert("Missing URL", "Add an online course URL first.");
                      return;
                    }
                    void openExternalLink(profileForm.onlineCoursesUrl.trim(), "Online courses");
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.inlineActionBtnText}>Open Courses</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.saveProfileBtn}
                onPress={handleSaveCoachProfile}
                disabled={savingProfile}
                activeOpacity={0.85}
              >
                <Text style={styles.saveProfileBtnText}>
                  {savingProfile ? "Saving..." : "Save Profile"}
                </Text>
              </TouchableOpacity>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={170}>
            <Card variant="elevated" style={styles.card}>
              <View style={styles.planTopRow}>
                <View>
                  <Text style={styles.sectionTitle}>Coach Subscription</Text>
                  <Text style={styles.planName}>{activePlan?.name ?? "-"}</Text>
                </View>
                <View style={styles.planBadge}>
                  <Text style={styles.planBadgeText}>{workspace.subscription.status}</Text>
                </View>
              </View>
              <Text style={styles.planPrice}>
                {activePlan && activePlan.monthlyPrice > 0
                  ? `${formatGbp(activePlan.monthlyPrice)}/month`
                  : "Free"}
              </Text>
              <Text style={styles.valueSmall}>
                Renews{" "}
                {workspace.subscription.renewsAt
                  ? new Date(workspace.subscription.renewsAt).toLocaleDateString()
                  : "-"}
              </Text>
              <View style={styles.featureList}>
                {(activePlan?.featureBullets ?? []).map((feature) => (
                  <Text key={feature} style={styles.featureLine}>
                    • {feature}
                  </Text>
                ))}
              </View>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={200}>
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Upgrade Options</Text>
              {workspace.plans.map((plan) => {
                const isActive = plan.id === workspace.subscription.planId;
                const isBusy = updatingPlanId === plan.id;
                return (
                  <View key={plan.id} style={styles.planOptionCard}>
                    <View style={styles.planOptionTop}>
                      <Text style={styles.planOptionName}>{plan.name}</Text>
                      <Text style={styles.planOptionPrice}>
                        {plan.monthlyPrice > 0 ? `${formatGbp(plan.monthlyPrice)}/mo` : "Free"}
                      </Text>
                    </View>
                    <Text style={styles.planOptionDesc}>{plan.description}</Text>
                    <TouchableOpacity
                      style={[styles.planActionBtn, isActive && styles.planActionBtnActive]}
                      onPress={() => handlePlanSelect(plan.id)}
                      disabled={isBusy || isActive}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.planActionBtnText}>
                        {isActive ? "Current plan" : isBusy ? "Updating..." : "Activate"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={210}>
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Referral & commission payouts</Text>
              <Text style={styles.valueSmall}>
                Add UK bank details for monthly BACS-style referral settlements. This build stores values in
                plain mock data, never use real banking secrets here.
              </Text>
              <TextInput
                value={bankForm.accountHolderName}
                onChangeText={(v) => setBankForm((p) => ({ ...p, accountHolderName: v }))}
                style={styles.input}
                placeholder="Account holder name"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={bankForm.bankName}
                onChangeText={(v) => setBankForm((p) => ({ ...p, bankName: v }))}
                style={styles.input}
                placeholder="Bank name (optional)"
                placeholderTextColor={theme.colors.textMuted}
              />
              <TextInput
                value={bankForm.sortCode}
                onChangeText={(v) => setBankForm((p) => ({ ...p, sortCode: v }))}
                style={styles.input}
                placeholder="Sort code"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="numbers-and-punctuation"
              />
              <TextInput
                value={bankForm.accountNumber}
                onChangeText={(v) => setBankForm((p) => ({ ...p, accountNumber: v }))}
                style={styles.input}
                placeholder="Account number"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="number-pad"
                secureTextEntry
              />
              <TextInput
                value={bankForm.iban}
                onChangeText={(v) => setBankForm((p) => ({ ...p, iban: v }))}
                style={styles.input}
                placeholder="IBAN (if not using sort code / account no.)"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={styles.saveProfileBtn}
                onPress={() => void handleSaveBankDetails()}
                disabled={savingBank}
                activeOpacity={0.85}
              >
                <Text style={styles.saveProfileBtnText}>
                  {savingBank ? "Saving…" : "Save payout bank details"}
                </Text>
              </TouchableOpacity>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={225}>
            <Card style={styles.card}>
              <View style={styles.notifHeaderRow}>
                <Text style={styles.sectionTitle}>Notifications</Text>
                {notifications.some((n) => !n.read) ? (
                  <TouchableOpacity
                    onPress={() =>
                      void handleMarkNotificationsRead(
                        notifications.filter((n) => !n.read).map((n) => n.id)
                      )
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.notifMarkAll}>Mark all read</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <Text style={styles.valueSmall}>
                When admin marks commissions paid, you&apos;ll see an entry here (mock in-app only).
              </Text>
              {loadingNotifications ? (
                <Text style={styles.valueSmall}>Loading…</Text>
              ) : notifications.length === 0 ? (
                <Text style={styles.valueSmall}>No notifications yet.</Text>
              ) : (
                notifications.map((n) => (
                  <View
                    key={n.id}
                    style={[styles.notifRow, !n.read && styles.notifRowUnread]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notifTitle}>{n.title}</Text>
                      <Text style={styles.notifBody}>{n.body}</Text>
                      <Text style={styles.notifMeta}>
                        {new Date(n.createdAt).toLocaleString("en-GB")} · {n.kind}
                      </Text>
                    </View>
                    {!n.read ? (
                      <TouchableOpacity
                        style={styles.notifReadBtn}
                        onPress={() => void handleMarkNotificationsRead([n.id])}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.notifReadBtnText}>Read</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))
              )}
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={230}>
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Capability Unlocks</Text>
              <View style={styles.capabilityRow}>
                <Text style={styles.capabilityLabel}>Own supplement suppliers</Text>
                <Text style={styles.capabilityValue}>
                  {workspace.capabilities.ownSupplementSuppliers ? "Enabled" : "Locked"}
                </Text>
              </View>
              <View style={styles.capabilityRow}>
                <Text style={styles.capabilityLabel}>Sell online coaching plans</Text>
                <Text style={styles.capabilityValue}>
                  {workspace.capabilities.sellOnlineCoachingPlans ? "Enabled" : "Locked"}
                </Text>
              </View>
              <View style={styles.capabilityRow}>
                <Text style={styles.capabilityLabel}>Custom checkout branding</Text>
                <Text style={styles.capabilityValue}>
                  {workspace.capabilities.customCheckoutBranding ? "Enabled" : "Locked"}
                </Text>
              </View>
              <View style={styles.capabilityRow}>
                <Text style={styles.capabilityLabel}>Advanced client automation</Text>
                <Text style={styles.capabilityValue}>
                  {workspace.capabilities.advancedClientAutomation ? "Enabled" : "Locked"}
                </Text>
              </View>
              <View style={styles.quickActionRow}>
                <TouchableOpacity
                  style={styles.quickActionBtn}
                  onPress={() => router.push("/(protected)/(partner)/products")}
                  activeOpacity={0.85}
                >
                  <Text style={styles.quickActionText}>Open Products</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.quickActionBtn}
                  onPress={() => router.push("/(protected)/(partner)/clients")}
                  activeOpacity={0.85}
                >
                  <Text style={styles.quickActionText}>Open Clients</Text>
                </TouchableOpacity>
              </View>
            </Card>
          </AnimatedEntrance>

          <AnimatedEntrance delay={260}>
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Client Audit Trail</Text>
              <Text style={styles.valueSmall}>
                Audit timeline moved here for partner-side review.
              </Text>
              {clients.length ? (
                <View style={styles.auditClientRow}>
                  {clients.map((client) => {
                    const active = client.id === selectedAuditClientId;
                    return (
                      <TouchableOpacity
                        key={client.id}
                        style={[styles.auditClientPill, active && styles.auditClientPillActive]}
                        onPress={() => setSelectedAuditClientId(client.id)}
                        activeOpacity={0.85}
                      >
                        <Text
                          style={[
                            styles.auditClientPillText,
                            active && styles.auditClientPillTextActive,
                          ]}
                        >
                          {client.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.valueSmall}>No linked clients yet.</Text>
              )}
              {loadingAudit ? (
                <View style={{ marginTop: theme.spacing.sm }}>
                  <SkeletonBlock width="70%" height={12} style={{ marginBottom: 8 }} />
                  <SkeletonBlock width="90%" height={12} />
                </View>
              ) : (
                <View style={styles.auditTimelineWrap}>
                  <AuditTimeline
                    events={clientAuditEvents}
                    title=""
                    emptyText="No audit events for this client yet."
                    maxItems={8}
                  />
                </View>
              )}
            </Card>
          </AnimatedEntrance>
        </>
      ) : null}

      <AnimatedEntrance delay={170}>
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
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
    lineHeight: 22,
  },
  card: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.sm,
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
  },
  value: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  valueSmall: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  inviteCode: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    letterSpacing: 1,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
  },
  profileMeta: {
    flex: 1,
  },
  profileName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "700",
  },
  profileRole: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  profileCompany: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  bio: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 21,
  },
  chipWrap: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  specialtyChip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  specialtyChipText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  socialRow: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  socialBtn: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.editorialGlassBorder,
    backgroundColor: theme.colors.editorialGlassFill,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
  },
  socialBtnText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  input: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.sm,
  },
  textArea: {
    minHeight: 92,
    textAlignVertical: "top",
  },
  inlineActionRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  inlineActionBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.editorialGlassBorder,
    backgroundColor: theme.colors.editorialGlassFill,
    alignItems: "center",
    paddingVertical: 9,
  },
  inlineActionBtnText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  saveProfileBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: 11,
  },
  saveProfileBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  planTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  planName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
  },
  planBadge: {
    borderRadius: theme.borderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.45)",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
  },
  planBadgeText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  planPrice: {
    marginTop: theme.spacing.sm,
    color: theme.colors.primary,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
  },
  featureList: {
    marginTop: theme.spacing.md,
    gap: 6,
  },
  featureLine: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  planOptionCard: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  planOptionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  planOptionName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  planOptionPrice: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  planOptionDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
  },
  planActionBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: 9,
  },
  planActionBtnActive: {
    borderColor: "rgba(34, 197, 94, 0.45)",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
  },
  planActionBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  capabilityRow: {
    marginTop: theme.spacing.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    paddingBottom: theme.spacing.sm,
  },
  capabilityLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    flex: 1,
  },
  capabilityValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  quickActionRow: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  quickActionBtn: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.editorialGlassBorder,
    backgroundColor: theme.colors.editorialGlassFill,
    paddingVertical: 10,
    alignItems: "center",
  },
  quickActionText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  auditClientRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    flexWrap: "wrap",
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  auditClientPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  auditClientPillActive: {
    borderColor: "rgba(197, 166, 117, 0.62)",
    backgroundColor: "rgba(197, 166, 117, 0.14)",
  },
  auditClientPillText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  auditClientPillTextActive: {
    color: theme.colors.text,
  },
  auditTimelineWrap: {
    marginTop: theme.spacing.xs,
  },
  logoutBtn: {
    padding: theme.spacing.lg,
    alignItems: "center",
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.5)",
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  logoutText: {
    color: theme.colors.danger,
    fontWeight: "700",
    fontSize: theme.fontSize.md,
  },
  notifHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
  },
  notifMarkAll: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  notifRow: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    flexDirection: "row",
    gap: theme.spacing.sm,
    alignItems: "flex-start",
  },
  notifRowUnread: {
    borderColor: theme.colors.editorialWarmBorder,
  },
  notifTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  notifBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    lineHeight: 18,
  },
  notifMeta: {
    color: theme.colors.textMuted,
    fontSize: 10,
    marginTop: 6,
  },
  notifReadBtn: {
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
  },
  notifReadBtnText: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: "700",
  },
});
