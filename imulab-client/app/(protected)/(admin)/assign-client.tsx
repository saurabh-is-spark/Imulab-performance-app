import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AnimatedEntrance } from "../../../components/AnimatedEntrance";
import { ScreenScaffold } from "../../../components/ScreenScaffold";
import { theme } from "../../../lib/theme";
import type { SessionUser } from "../../../lib/types";
import { assignClientToPartner, getUsersByRole } from "../../../services/api";

export default function AssignClientScreen() {
  const router = useRouter();
  const [clients, setClients] = useState<SessionUser[]>([]);
  const [partners, setPartners] = useState<SessionUser[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [assigningClientId, setAssigningClientId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [clientData, partnerData] = await Promise.all([
        getUsersByRole("client"),
        getUsersByRole("partner"),
      ]);
      setClients(clientData);
      setPartners(partnerData);
      if (partnerData.length) {
        setSelectedPartnerId(partnerData[0].id);
      }
    }

    load();
  }, []);

  async function assign(clientId: string) {
    if (!selectedPartnerId) {
      Alert.alert("No partner selected", "Choose a partner before assigning clients.");
      return;
    }

    setAssigningClientId(clientId);
    await assignClientToPartner(clientId, selectedPartnerId);
    setAssigningClientId(null);

    Alert.alert("Client linked", "The selected client is now linked to this partner.");
  }

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Assign Client</Text>
        <Text style={styles.subtitle}>
          Select a partner, then tap a client to complete the link.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={110}>
        <Text style={styles.sectionTitle}>Partners</Text>
        {partners.map((partner, index) => (
          <AnimatedEntrance key={partner.id} delay={150 + index * 55}>
            <TouchableOpacity
              onPress={() => setSelectedPartnerId(partner.id)}
              style={[
                styles.optionCard,
                selectedPartnerId === partner.id && styles.optionCardSelected,
              ]}
              activeOpacity={0.85}
            >
              <Text style={styles.optionTitle}>{partner.name}</Text>
              <Text style={styles.optionSubtitle}>Code: {partner.inviteCode ?? "-"}</Text>
            </TouchableOpacity>
          </AnimatedEntrance>
        ))}
      </AnimatedEntrance>

      <AnimatedEntrance delay={180}>
        <Text style={[styles.sectionTitle, styles.clientsTitle]}>Clients</Text>
        {clients.map((client, index) => {
          const isAssigning = assigningClientId === client.id;
          return (
            <AnimatedEntrance key={client.id} delay={220 + index * 55}>
              <TouchableOpacity
                onPress={() => assign(client.id)}
                style={styles.optionCard}
                disabled={!selectedPartnerId || !!assigningClientId}
                activeOpacity={0.85}
              >
                <View style={styles.clientRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{client.name}</Text>
                    <Text style={styles.optionSubtitle}>{client.email}</Text>
                  </View>
                  <Text style={styles.actionText}>
                    {isAssigning ? "Linking..." : "Link"}
                  </Text>
                </View>
              </TouchableOpacity>
            </AnimatedEntrance>
          );
        })}
      </AnimatedEntrance>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 3,
  },
  backBtn: {
    marginTop: theme.spacing.sm,
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
  },
  backBtnText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.md,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
    lineHeight: 21,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.md,
  },
  clientsTitle: {
    marginTop: theme.spacing.xl,
  },
  optionCard: {
    backgroundColor: theme.colors.card,
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.sm,
  },
  optionCardSelected: {
    borderColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  optionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
  },
  optionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  clientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  actionText: {
    color: theme.colors.primary,
    fontWeight: "700",
    fontSize: theme.fontSize.sm,
  },
});
