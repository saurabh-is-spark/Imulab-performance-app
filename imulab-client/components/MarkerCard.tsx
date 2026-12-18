import { StyleSheet, Text, View } from "react-native";
import { Card } from "./Card";
import type { Marker } from "../lib/types";
import { theme } from "../lib/theme";

const statusColors: Record<string, string> = {
  optimal: theme.colors.optimal,
  borderline: theme.colors.borderline,
  high: theme.colors.high,
  low: theme.colors.low,
};

interface MarkerCardProps {
  marker: Marker;
  showReference?: boolean;
}

export function MarkerCard({ marker, showReference = true }: MarkerCardProps) {
  const color = statusColors[marker.status] ?? theme.colors.textSecondary;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.name}>{marker.name}</Text>
        <View style={[styles.badge, { backgroundColor: color + "30" }]}>
          <Text style={[styles.status, { color }]}>{marker.status}</Text>
        </View>
      </View>
      <Text style={styles.value}>
        {marker.value} {marker.unit}
      </Text>
      {showReference && marker.referenceRange && (
        <Text style={styles.reference}>Ref: {marker.referenceRange}</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: theme.spacing.md,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xs,
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
  badge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  status: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.medium,
    textTransform: "capitalize",
  },
  value: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
  },
  reference: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
});
