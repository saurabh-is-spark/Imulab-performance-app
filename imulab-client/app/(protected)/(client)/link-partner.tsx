import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { Card } from "../../../components/Card";
import { EditorialPillTabs } from "../../../components/EditorialPillTabs";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { TAB_BAR_BOTTOM_PADDING } from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import type { PartnerKind } from "../../../lib/types";
import { getUsersByRole, linkClientToPartner } from "../../../services/api";

type DirectoryKind = "coach" | "clinician" | "gym";

interface DirectoryEntry {
  partnerId: string;
  inviteCode: string;
  name: string;
  kind: DirectoryKind;
  delivery: string;
  bio: string;
  photoUrl: string;
}

const DIRECTORY_PRESETS: Record<
  string,
  Omit<DirectoryEntry, "partnerId" | "inviteCode" | "name">
> = {
  "2": {
    kind: "coach",
    delivery: "Online coaching",
    bio: "Blood-led performance coaching with weekly training and recovery optimisation.",
    photoUrl:
      "https://images.unsplash.com/photo-1600180758890-6b94519a8ba6?auto=format&fit=crop&w=900&q=80",
  },
  "4": {
    kind: "clinician",
    delivery: "One-to-one consultations",
    bio: "Clinical interpretation for hormone, thyroid, and cardiometabolic blood-test findings.",
    photoUrl:
      "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=900&q=80",
  },
  "5": {
    kind: "coach",
    delivery: "Online coaching",
    bio: "Lifestyle and nutrition coaching with practical habits built from biomarker insights.",
    photoUrl:
      "https://images.unsplash.com/photo-1545167622-3a6ac756afa4?auto=format&fit=crop&w=900&q=80",
  },
  "7": {
    kind: "gym",
    delivery: "In-person training & programmes",
    bio: "Strength and conditioning gym, member programmes, coaching, and IMULAB affiliate perks.",
    photoUrl:
      "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
  },
};

function partnerKindToDirectoryKind(pk?: PartnerKind): DirectoryKind | null {
  if (!pk) return null;
  if (pk === "gym") return "gym";
  if (pk === "clinic") return "clinician";
  return "coach";
}

function getKindLabel(kind: DirectoryKind): string {
  if (kind === "coach") return "Coach";
  if (kind === "clinician") return "Clinician";
  return "Gym";
}

export default function LinkPartnerScreen() {
  const { user, updateSessionUser } = useAuth();
  const router = useRouter();
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | DirectoryKind>("all");
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);

  useEffect(() => {
    async function loadDirectory() {
      const partners = await getUsersByRole("partner");
      const entries = partners
        .filter((partner) => !!partner.inviteCode)
        .map<DirectoryEntry>((partner) => {
          const preset = DIRECTORY_PRESETS[partner.id] ?? {
            kind: "coach" as DirectoryKind,
            delivery: "Online coaching",
            bio: "IMULAB practitioner offering blood-test interpretation and health guidance.",
            photoUrl:
              "https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=900&q=80",
          };

          const fromApi = partnerKindToDirectoryKind(partner.partnerKind);

          return {
            partnerId: partner.id,
            inviteCode: partner.inviteCode ?? "",
            name: partner.name,
            kind: fromApi ?? preset.kind,
            delivery: preset.delivery,
            bio: preset.bio,
            photoUrl: preset.photoUrl,
          };
        });

      setDirectory(entries);
    }

    void loadDirectory();
  }, []);

  const filteredDirectory = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    return directory.filter((entry) => {
      if (kindFilter !== "all" && entry.kind !== kindFilter) return false;
      if (!searchTerm) return true;
      return (
        entry.name.toLowerCase().includes(searchTerm) ||
        entry.bio.toLowerCase().includes(searchTerm) ||
        entry.delivery.toLowerCase().includes(searchTerm)
      );
    });
  }, [directory, kindFilter, search]);

  async function performLink(code: string, preferredPartnerId?: string) {
    if (!user) return;

    setLoading(true);
    setMessage("");

    const normalisedCode = code.trim().toUpperCase();
    const success = await linkClientToPartner(user.email, normalisedCode);

    setLoading(false);

    if (success) {
      const resolvedPartner =
        directory.find((entry) => entry.inviteCode.toUpperCase() === normalisedCode) ??
        (preferredPartnerId
          ? directory.find((entry) => entry.partnerId === preferredPartnerId)
          : undefined);

      if (resolvedPartner) {
        await updateSessionUser({ linkedPartnerId: resolvedPartner.partnerId });
        setMessage(`Linked successfully with ${resolvedPartner.name}.`);
      } else {
        setMessage("Practitioner linked successfully.");
      }

      setInviteCode("");
    } else {
      setMessage("Invite code not recognised. Please check and try again.");
    }
  }

  function openConsentPrompt(code: string, partnerId?: string, partnerName?: string) {
    if (!user) return;

    Alert.alert(
      "Share medical data with practitioner?",
      "You are about to share sensitive health data and blood-test results with this practitioner. By continuing, you confirm explicit GDPR consent and allow secure processing for care recommendations.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "I Agree and Share",
          style: "default",
          onPress: () => {
            void performLink(code, partnerId);
            if (partnerName) {
              setMessage(`Linking with ${partnerName}...`);
            }
          },
        },
      ]
    );
  }

  function handleLinkByCode() {
    if (!inviteCode.trim()) {
      Alert.alert("Missing code", "Enter a practitioner invite code first.");
      return;
    }

    const matched = directory.find(
      (entry) => entry.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase()
    );

    openConsentPrompt(inviteCode, matched?.partnerId, matched?.name);
  }

  const isSuccess = message.toLowerCase().includes("success") || message.toLowerCase().includes("linked");

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={{ paddingBottom: TAB_BAR_BOTTOM_PADDING + theme.spacing.xxl }}
    >
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Connect Practitioner</Text>
        <Text style={styles.subtitle}>
          Use an invite code or choose from the directory below.
        </Text>
        <Text style={styles.gdprNote}>
          GDPR notice: linking a practitioner gives them secure access to your blood-test results
          and care-plan history.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={80}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.inputLabel}>Invite code</Text>
          <TextInput
            placeholder="Example: PARTNER20"
            placeholderTextColor={theme.colors.textMuted}
            value={inviteCode}
            onChangeText={setInviteCode}
            style={styles.input}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!loading}
          />

          <TouchableOpacity
            onPress={handleLinkByCode}
            style={[styles.button, loading && styles.buttonDisabled]}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>{loading ? "Linking..." : "Link Practitioner"}</Text>
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={120}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.sectionTitle}>Practitioner Directory</Text>
          <Text style={styles.sectionHint}>
            Choose a coach, gym, or clinician, then confirm sharing before linking.
          </Text>

          <TextInput
            placeholder="Search coaches, gyms, or clinicians"
            placeholderTextColor={theme.colors.textMuted}
            value={search}
            onChangeText={setSearch}
            style={styles.input}
            autoCorrect={false}
          />

          <EditorialPillTabs
            kicker="Filter directory"
            style={{ marginBottom: theme.spacing.sm }}
            value={kindFilter}
            onChange={setKindFilter}
            tabs={[
              { value: "all", label: "All" },
              { value: "coach", label: "Coaches" },
              { value: "clinician", label: "Clinicians" },
              { value: "gym", label: "Gyms" },
            ]}
          />

          {filteredDirectory.length === 0 ? (
            <Text style={styles.emptyDirectory}>No practitioners match your search.</Text>
          ) : (
            filteredDirectory.map((entry) => (
              <View key={entry.partnerId} style={styles.directoryCard}>
                <View style={styles.directoryHeader}>
                  <Image source={{ uri: entry.photoUrl }} style={styles.directoryPhoto} contentFit="cover" />
                  <View style={styles.directoryTextWrap}>
                    <Text style={styles.directoryName}>{entry.name}</Text>
                    <Text style={styles.directoryRole}>
                      {getKindLabel(entry.kind)} · {entry.delivery}
                    </Text>
                  </View>
                </View>
                <Text style={styles.directoryBio}>{entry.bio}</Text>
                <TouchableOpacity
                  style={styles.directoryAction}
                  onPress={() => openConsentPrompt(entry.inviteCode, entry.partnerId, entry.name)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.directoryActionText}>Select and Share</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </Card>
      </AnimatedEntrance>

      {message ? (
        <AnimatedEntrance delay={180}>
          <View
            style={[
              styles.messageBox,
              isSuccess ? styles.messageSuccess : styles.messageError,
            ]}
          >
            <Text
              style={[
                styles.messageText,
                isSuccess ? styles.messageTextSuccess : styles.messageTextError,
              ]}
            >
              {message}
            </Text>
          </View>
        </AnimatedEntrance>
      ) : null}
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
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    lineHeight: 23,
    fontFamily: theme.fonts.body,
  },
  gdprNote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.lg,
    lineHeight: 19,
    fontFamily: theme.fonts.body,
  },
  card: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.xs,
    fontFamily: theme.fonts.body,
  },
  sectionHint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  inputLabel: {
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.sm,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  input: {
    backgroundColor: theme.colors.backgroundAlt,
    color: theme.colors.text,
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.md,
    fontSize: theme.fontSize.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    fontFamily: theme.fonts.mono,
  },
  button: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: theme.colors.background,
    fontWeight: "700",
    fontSize: theme.fontSize.md,
    fontFamily: theme.fonts.body,
  },
  emptyDirectory: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  directoryCard: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
  },
  directoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  directoryPhoto: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.chip,
  },
  directoryTextWrap: {
    flex: 1,
  },
  directoryName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  directoryRole: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    fontFamily: theme.fonts.body,
  },
  directoryBio: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  directoryAction: {
    marginTop: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    paddingVertical: 10,
  },
  directoryActionText: {
    color: theme.colors.background,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  messageBox: {
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
  },
  messageSuccess: {
    backgroundColor: "rgba(34, 197, 94, 0.16)",
    borderColor: "rgba(34, 197, 94, 0.4)",
  },
  messageError: {
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    borderColor: "rgba(239, 68, 68, 0.4)",
  },
  messageText: {
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontFamily: theme.fonts.body,
  },
  messageTextSuccess: {
    color: theme.colors.success,
  },
  messageTextError: {
    color: theme.colors.danger,
  },
});
