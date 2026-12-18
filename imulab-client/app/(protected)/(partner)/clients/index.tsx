import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { useAuth } from "../../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../../components/AnimatedEntrance";
import { Card } from "../../../../components/Card";
import { PressableScale } from "../../../../components/PressableScale";
import { ScreenScaffold } from "../../../../components/ScreenScaffold";
import { SkeletonBlock } from "../../../../components/SkeletonBlock";
import { TAB_BAR_BOTTOM_PADDING } from "../../../../lib/tabBarStyles";
import { theme } from "../../../../lib/theme";
import type { PartnerClientInvite, SessionUser } from "../../../../lib/types";
import {
  createPartnerClientInvite,
  getClientsByPartnerId,
  getPartnerClientInvites,
} from "../../../../services/api";

type ListFilter = "all" | "active" | "pending";

type ClientRow =
  | {
      id: string;
      type: "active";
      name: string;
      email: string;
      clientId: string;
    }
  | {
      id: string;
      type: "pending";
      name: string;
      email: string;
      inviteCode: string;
      createdAt: string;
    };

const IOS_APP_URL = "https://apps.apple.com";
const ANDROID_APP_URL = "https://play.google.com/store/apps";
const EMAIL_HERO_IMAGE =
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/67546043ecaebd616f6df819_team.png";

function getClientInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]).join("").toUpperCase() || "?";
}

function inviteFullName(invite: PartnerClientInvite): string {
  return `${invite.clientFirstName} ${invite.clientLastName}`.trim();
}

function buildInviteEmailBody(invite: PartnerClientInvite): string {
  return [
    `Hi ${invite.clientFirstName},`,
    "",
    "You've been invited to IMULAB by your practitioner.",
    "",
    `Join code: ${invite.inviteCode}`,
    `Download app: ${invite.appDownloadUrl}`,
    `iOS: ${IOS_APP_URL}`,
    `Android: ${ANDROID_APP_URL}`,
    `QR code: ${invite.qrCodeUrl}`,
    "",
    "After installing, open the app, create your account, and enter your join code to connect.",
    "",
    "Support: support@imulab.co",
  ].join("\n");
}

export default function PartnerClients() {
  const router = useRouter();
  const { user } = useAuth();

  const [activeClients, setActiveClients] = useState<SessionUser[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PartnerClientInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ListFilter>("all");
  const [search, setSearch] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [goal, setGoal] = useState("");
  const [gdprConfirmed, setGdprConfirmed] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [latestInvite, setLatestInvite] = useState<PartnerClientInvite | null>(null);

  useEffect(() => {
    async function load() {
      if (!user || user.role !== "partner") {
        setLoading(false);
        return;
      }
      const [clientsData, invitesData] = await Promise.all([
        getClientsByPartnerId(user.id),
        getPartnerClientInvites(user.id),
      ]);
      setActiveClients(clientsData);
      setPendingInvites(invitesData.filter((invite) => invite.status === "pending"));
      setLoading(false);
    }
    load();
  }, [user]);

  const rows = useMemo<ClientRow[]>(() => {
    const activeRows: ClientRow[] = activeClients.map((client) => ({
      id: `active-${client.id}`,
      type: "active",
      name: client.name,
      email: client.email,
      clientId: client.id,
    }));

    const pendingRows: ClientRow[] = pendingInvites.map((invite) => ({
      id: `pending-${invite.id}`,
      type: "pending",
      name: inviteFullName(invite),
      email: invite.clientEmail,
      inviteCode: invite.inviteCode,
      createdAt: invite.createdAt,
    }));

    const combined = [...activeRows, ...pendingRows];
    const trimmedSearch = search.trim().toLowerCase();

    return combined
      .filter((row) => {
        if (filter === "active" && row.type !== "active") return false;
        if (filter === "pending" && row.type !== "pending") return false;
        if (!trimmedSearch) return true;
        return (
          row.name.toLowerCase().includes(trimmedSearch) ||
          row.email.toLowerCase().includes(trimmedSearch)
        );
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [activeClients, filter, pendingInvites, search]);

  async function openInviteEmailDraft(invite: PartnerClientInvite) {
    const subject = encodeURIComponent(
      `You're invited to IMULAB${invite.clientGoal ? ` · ${invite.clientGoal}` : ""}`
    );
    const body = encodeURIComponent(buildInviteEmailBody(invite));
    const emailUrl = `mailto:${encodeURIComponent(invite.clientEmail)}?subject=${subject}&body=${body}`;

    const canOpen = await Linking.canOpenURL(emailUrl);
    if (!canOpen) {
      Alert.alert(
        "Email app unavailable",
        "No email app is configured on this device. You can still copy the invite details below."
      );
      return;
    }
    await Linking.openURL(emailUrl);
  }

  async function handleSendInvite() {
    if (!user || user.role !== "partner") return;

    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      Alert.alert("Missing details", "Add first name, last name, and email before sending.");
      return;
    }

    if (!gdprConfirmed) {
      Alert.alert(
        "GDPR confirmation required",
        "Confirm you have permission to email this client before sending the invite."
      );
      return;
    }

    setSendingInvite(true);
    try {
      const created = await createPartnerClientInvite(user.id, {
        clientFirstName: firstName.trim(),
        clientLastName: lastName.trim(),
        clientEmail: email.trim(),
        clientGoal: goal.trim() || undefined,
        consentToEmailMarketing: gdprConfirmed,
      });

      setPendingInvites((prev) => [created, ...prev]);
      setLatestInvite(created);

      setFirstName("");
      setLastName("");
      setEmail("");
      setGoal("");
      setGdprConfirmed(false);

      await openInviteEmailDraft(created);
    } catch (error) {
      Alert.alert(
        "Invite not sent",
        error instanceof Error ? error.message : "Unable to create invite right now."
      );
    } finally {
      setSendingInvite(false);
    }
  }

  if (loading) {
    return (
      <ScreenScaffold
        scroll
        contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl }}
      >
        <View style={styles.loadingHeader}>
          <SkeletonBlock width={120} height={24} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="80%" height={13} />
        </View>
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={`client-list-skeleton-${index}`} style={styles.clientCard}>
            <SkeletonBlock width="48%" height={15} style={{ marginBottom: 10 }} />
            <SkeletonBlock width={160} height={12} />
          </Card>
        ))}
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl }}
    >
      <AnimatedEntrance>
        <Text style={styles.title}>Clients</Text>
        <Text style={styles.subtitle}>
          Search clients, filter active or pending, and send GDPR-confirmed app invites.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={30}>
        <Card style={styles.searchCard}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search client name or email"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.searchInput}
            autoCapitalize="none"
          />
          <View style={styles.filterRow}>
            {(["all", "active", "pending"] as const).map((item) => (
              <TouchableOpacity
                key={item}
                style={[styles.filterChip, filter === item && styles.filterChipActive]}
                onPress={() => setFilter(item)}
                activeOpacity={0.85}
              >
                <Text style={[styles.filterChipText, filter === item && styles.filterChipTextActive]}>
                  {item === "all" ? "All" : item === "active" ? "Active" : "Pending"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={55}>
        <Card style={styles.inviteCard}>
          <Text style={styles.sectionTitle}>Request Client Join</Text>
          <Text style={styles.sectionBody}>
            Create a personalised invite email with app links, QR code, and your unique join code.
          </Text>

          <TextInput
            value={firstName}
            onChangeText={setFirstName}
            placeholder="Client first name"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
          />
          <TextInput
            value={lastName}
            onChangeText={setLastName}
            placeholder="Client last name"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
          />
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Client email"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInput
            value={goal}
            onChangeText={setGoal}
            placeholder="Optional goal (e.g. recovery, performance)"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
          />

          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => setGdprConfirmed((prev) => !prev)}
            activeOpacity={0.85}
          >
            <View style={[styles.checkbox, gdprConfirmed && styles.checkboxChecked]}>
              <Text style={styles.checkboxTick}>{gdprConfirmed ? "✓" : ""}</Text>
            </View>
            <Text style={styles.checkboxText}>
              I confirm this client agreed to receive onboarding and marketing emails from IMULAB.
            </Text>
          </TouchableOpacity>

          <Text style={styles.gdprHelpText}>
            GDPR note: only send invitations when you have clear consent. Contact support@imulab.co for compliance requests.
          </Text>

          <PressableScale
            onPress={handleSendInvite}
            disabled={sendingInvite}
            containerStyle={[styles.inviteBtn, sendingInvite && styles.disabledInviteBtn]}
          >
            <Text style={styles.inviteBtnText}>{sendingInvite ? "Creating invite..." : "Create and Email Invite"}</Text>
          </PressableScale>

          {latestInvite ? (
            <View style={styles.emailPreview}>
              <Image source={{ uri: EMAIL_HERO_IMAGE }} style={styles.emailHeroImage} contentFit="cover" />
              <Text style={styles.emailPreviewTitle}>Invite Email Preview</Text>
              <Text style={styles.emailPreviewLine}>To: {latestInvite.clientEmail}</Text>
              <Text style={styles.emailPreviewLine}>Join code: {latestInvite.inviteCode}</Text>
              <Text style={styles.emailPreviewLine}>App: {latestInvite.appDownloadUrl}</Text>
              <Image source={{ uri: latestInvite.qrCodeUrl }} style={styles.qrImage} contentFit="cover" />
              <TouchableOpacity
                style={styles.previewBtn}
                onPress={() => openInviteEmailDraft(latestInvite)}
                activeOpacity={0.85}
              >
                <Text style={styles.previewBtnText}>Open Email Draft Again</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={80}>
        <Text style={styles.sectionTitle}>Client List</Text>
      </AnimatedEntrance>

      {rows.length === 0 ? (
        <AnimatedEntrance delay={110}>
          <Card>
            <Text style={styles.emptyTitle}>
              {activeClients.length === 0 && pendingInvites.length === 0
                ? "No clients yet"
                : "No clients match this filter"}
            </Text>
            <Text style={styles.emptySubtitle}>
              {activeClients.length === 0 && pendingInvites.length === 0
                ? "Clients and pending invitations will appear here."
                : "Try a different filter or search term."}
            </Text>
          </Card>
        </AnimatedEntrance>
      ) : (
        rows.map((row, index) => (
          <AnimatedEntrance key={row.id} delay={110 + index * 40}>
            <PressableScale
              onPress={() => {
                if (row.type === "pending") return;
                router.push({
                  pathname: "/(protected)/(partner)/clients/client-results",
                  params: { clientId: row.clientId, clientName: row.name },
                });
              }}
              disabled={row.type === "pending"}
            >
              <Card style={styles.clientCard}>
                <View style={styles.clientRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarInitials}>{getClientInitials(row.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clientName}>{row.name}</Text>
                    <Text style={styles.clientEmail}>{row.email}</Text>
                    {row.type === "active" ? (
                      <Text style={styles.statusLinked}>Linked</Text>
                    ) : (
                      <Text style={styles.statusPending}>
                        Awaiting approval · code {row.inviteCode} · sent {new Date(row.createdAt).toLocaleDateString("en-GB")}
                      </Text>
                    )}
                  </View>
                </View>
              </Card>
            </PressableScale>
          </AnimatedEntrance>
        ))
      )}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  loadingHeader: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.sm,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    lineHeight: 22,
  },
  searchCard: {
    marginBottom: theme.spacing.md,
  },
  searchInput: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
  },
  filterRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  filterChip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
  },
  filterChipActive: {
    borderColor: "rgba(197, 166, 117, 0.6)",
    backgroundColor: "rgba(197, 166, 117, 0.14)",
  },
  filterChipText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  filterChipTextActive: {
    color: theme.colors.text,
  },
  inviteCard: {
    marginBottom: theme.spacing.lg,
    backgroundColor: "rgba(18, 18, 18, 0.94)",
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.xs,
  },
  sectionBody: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.sm,
  },
  input: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    borderColor: "rgba(34, 197, 94, 0.65)",
    backgroundColor: "rgba(34, 197, 94, 0.2)",
  },
  checkboxTick: {
    color: theme.colors.success,
    fontWeight: "800",
    fontSize: theme.fontSize.xs,
  },
  checkboxText: {
    color: theme.colors.textSecondary,
    flex: 1,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  gdprHelpText: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  inviteBtn: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
  },
  disabledInviteBtn: {
    opacity: 0.5,
  },
  inviteBtnText: {
    color: theme.colors.background,
    fontWeight: "800",
    fontSize: theme.fontSize.sm,
  },
  emailPreview: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
  },
  emailHeroImage: {
    width: "100%",
    height: 120,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
  },
  emailPreviewTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    marginBottom: theme.spacing.xs,
  },
  emailPreviewLine: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  qrImage: {
    width: 120,
    height: 120,
    borderRadius: theme.borderRadius.sm,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    alignSelf: "flex-start",
    backgroundColor: "#FFF",
  },
  previewBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    paddingVertical: 9,
  },
  previewBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 21,
  },
  clientCard: {
    marginBottom: theme.spacing.md,
  },
  clientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  clientName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  clientEmail: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  statusLinked: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    fontWeight: "700",
  },
  statusPending: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
    marginTop: 4,
    fontWeight: "700",
  },
});
