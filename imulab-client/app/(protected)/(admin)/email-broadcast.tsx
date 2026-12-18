import { useCallback, useEffect, useState } from "react";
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
import type { AdminEmailAudience, AdminEmailBroadcastLog } from "../../../lib/types";
import { theme } from "../../../lib/theme";
import { getAdminEmailBroadcasts, sendAdminEmailBroadcast } from "../../../services/api";

const AUDIENCE_OPTIONS: { value: AdminEmailAudience; label: string; hint: string }[] = [
  { value: "partners", label: "Partners", hint: "All partner accounts" },
  { value: "clients", label: "Clients", hint: "All client accounts (log only in mock)" },
  { value: "both", label: "Both", hint: "Partners + clients" },
];

export default function AdminEmailBroadcastScreen() {
  const [audience, setAudience] = useState<AdminEmailAudience>("partners");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<AdminEmailBroadcastLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const rows = await getAdminEmailBroadcasts();
      setHistory(rows);
    } catch (e) {
      Alert.alert(
        "Could not load history",
        e instanceof Error ? e.message : "Try again later."
      );
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function handleSend() {
    const sub = subject.trim();
    const msg = body.trim();
    if (!sub || !msg) {
      Alert.alert("Missing fields", "Add a subject and message.");
      return;
    }
    setSending(true);
    try {
      const result = await sendAdminEmailBroadcast({ audience, subject: sub, body: msg });
      Alert.alert(
        "Queued (mock)",
        `Recorded broadcast to ${result.recipientCount} recipient email(s). Partners also get an in-app copy under Settings → Notifications. Connect SendGrid / Postmark / SES in production.`
      );
      setSubject("");
      setBody("");
      await loadHistory();
    } catch (e) {
      Alert.alert("Send failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <Text style={styles.title}>Email partners & clients</Text>
        <Text style={styles.subtitle}>
          Compose a broadcast. This demo logs recipients and surfaces a copy in-app for partners only;
          clients would receive real email once an ESP is wired up.
        </Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={100}>
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.sectionTitle}>Audience</Text>
          <View style={styles.audienceRow}>
            {AUDIENCE_OPTIONS.map((opt) => {
              const on = audience === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.audienceChip, on && styles.audienceChipOn]}
                  onPress={() => setAudience(opt.value)}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.audienceChipText, on && styles.audienceChipTextOn]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.hint}>
            {AUDIENCE_OPTIONS.find((o) => o.value === audience)?.hint}
          </Text>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={140}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Message</Text>
          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="Subject line"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
          />
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder="Write your message…"
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.input, styles.bodyInput]}
            multiline
            textAlignVertical="top"
          />
          <TouchableOpacity
            style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
            onPress={() => void handleSend()}
            disabled={sending}
            activeOpacity={0.85}
          >
            {sending ? (
              <ActivityIndicator color={theme.colors.background} />
            ) : (
              <Text style={styles.sendBtnText}>Send broadcast</Text>
            )}
          </TouchableOpacity>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={180}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Recent broadcasts</Text>
          {loadingHistory ? (
            <ActivityIndicator color={theme.colors.primary} style={{ marginVertical: 16 }} />
          ) : history.length === 0 ? (
            <Text style={styles.hint}>No sends yet.</Text>
          ) : (
            history.slice(0, 12).map((row, i) => (
              <View key={row.id} style={[styles.historyBlock, i === 0 && styles.historyBlockFirst]}>
                <Text style={styles.historySubject}>{row.subject}</Text>
                <Text style={styles.historyMeta}>
                  {new Date(row.createdAt).toLocaleString("en-GB")} · {row.audience} ·{" "}
                  {row.recipientEmails.length} recipients
                </Text>
                <Text style={styles.historyPreview} numberOfLines={2}>
                  {row.body}
                </Text>
              </View>
            ))
          )}
        </Card>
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
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    lineHeight: 20,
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
  audienceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  audienceChip: {
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
  },
  audienceChipOn: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.editorialWarmFill,
  },
  audienceChipText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  audienceChipTextOn: {
    color: theme.colors.primaryLight,
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
    lineHeight: 18,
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
  bodyInput: {
    minHeight: 140,
  },
  sendBtn: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    alignItems: "center",
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
  sendBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
  },
  historyBlock: {
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  historyBlockFirst: {
    marginTop: 0,
    paddingTop: 0,
    borderTopWidth: 0,
  },
  historySubject: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  historyMeta: {
    color: theme.colors.textMuted,
    fontSize: 10,
    marginTop: 4,
  },
  historyPreview: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 6,
    lineHeight: 18,
  },
});
