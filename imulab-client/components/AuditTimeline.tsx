import { StyleSheet, Text, View } from "react-native";
import type { AuditEvent, DataShareScopeMode } from "../lib/types";
import { theme } from "../lib/theme";

interface AuditTimelineProps {
  events: AuditEvent[];
  title?: string;
  emptyText?: string;
  maxItems?: number;
}

function eventTitle(type: AuditEvent["type"]): string {
  switch (type) {
    case "consent_granted":
      return "Consent granted";
    case "consent_revoked":
      return "Consent revoked";
    case "panel_shared":
      return "Panel shared";
    case "care_plan_sent":
      return "Care plan sent";
    case "care_plan_countered":
      return "Care plan countered";
    case "care_plan_partner_updated":
      return "Care plan updated";
    default:
      return "Audit event";
  }
}

function eventAccent(type: AuditEvent["type"]): string {
  if (type === "consent_revoked") return theme.colors.danger;
  if (type === "panel_shared") return theme.colors.primary;
  return theme.colors.accent;
}

function formatScope(mode?: DataShareScopeMode): string | null {
  if (!mode) return null;
  if (mode === "none") return "Scope: Linked (no lab data shared)";
  if (mode === "full_panel") return "Scope: Full panel";
  if (mode === "systems") return "Scope: Selected systems";
  return "Scope: Selected markers";
}

export function AuditTimeline({
  events,
  title = "Audit Timeline",
  emptyText = "No audit events yet.",
  maxItems = 8,
}: AuditTimelineProps) {
  const ordered = events
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, maxItems);

  return (
    <View>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {ordered.length === 0 ? (
        <Text style={styles.emptyText}>{emptyText}</Text>
      ) : (
        ordered.map((event) => {
          const scopeLabel = formatScope(event.metadata?.scopeMode);
          return (
            <View key={event.id} style={styles.item}>
              <View style={[styles.dot, { backgroundColor: eventAccent(event.type) }]} />
              <View style={styles.itemBody}>
                <View style={styles.itemHeader}>
                  <Text style={styles.itemTitle}>{eventTitle(event.type)}</Text>
                  <Text style={styles.itemDate}>
                    {new Date(event.createdAt).toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.itemSummary}>{event.summary}</Text>
                {scopeLabel ? <Text style={styles.itemMeta}>{scopeLabel}</Text> : null}
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "700",
    marginBottom: theme.spacing.sm,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  item: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 7,
  },
  itemBody: {
    flex: 1,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  itemTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  itemDate: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  itemSummary: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    marginTop: 4,
  },
  itemMeta: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
  },
});
