import { Ionicons } from "@expo/vector-icons";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { theme } from "../lib/theme";
import type { Marker, MarkerStatus } from "../lib/types";

function statusLabel(status: MarkerStatus): string {
  switch (status) {
    case "borderline":
      return "Borderline";
    case "high":
      return "Above range";
    case "low":
      return "Below range";
    default:
      return status;
  }
}

function statusColor(status: MarkerStatus): string {
  switch (status) {
    case "borderline":
      return theme.colors.warning;
    case "high":
    case "low":
      return theme.colors.danger;
    default:
      return theme.colors.textMuted;
  }
}

type Props = {
  visible: boolean;
  onClose: () => void;
  markers: Marker[];
};

export function MarkersImprovementModal({ visible, onClose, markers }: Props) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.backdropHit} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Markers to discuss</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={24} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.sheetSubtitle}>
            Based on your latest panel. Use this list with your practitioner, not as a self-diagnosis.
          </Text>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {markers.map((m) => (
              <View key={m.id} style={styles.row}>
                <View style={styles.rowTop}>
                  <Text style={styles.markerName}>{m.name}</Text>
                  <Text style={[styles.badge, { color: statusColor(m.status) }]}>
                    {statusLabel(m.status)}
                  </Text>
                </View>
                <Text style={styles.valueLine}>
                  {m.value} {m.unit}
                  {m.referenceRange ? ` · Ref ${m.referenceRange}` : ""}
                </Text>
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.86}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  backdropHit: {
    flex: 1,
  },
  sheet: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingBottom: theme.spacing.xl,
    maxHeight: "78%",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
  },
  sheetTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  sheetSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    paddingHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  scroll: {
    maxHeight: 360,
  },
  scrollContent: {
    paddingHorizontal: theme.layout.screenPadding,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  row: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.backgroundAlt,
  },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
  },
  markerName: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  badge: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  valueLine: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontFamily: theme.fonts.mono,
  },
  doneBtn: {
    marginHorizontal: theme.layout.screenPadding,
    marginTop: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    alignItems: "center",
  },
  doneBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
});
