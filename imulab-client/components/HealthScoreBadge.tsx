import { StyleSheet, Text, View } from "react-native";
import { theme } from "../lib/theme";

interface HealthScoreBadgeProps {
  score: number;
  size?: "sm" | "md" | "lg" | "xl";
  hideLabel?: boolean;
}

export function HealthScoreBadge({
  score,
  size = "md",
  hideLabel = false,
}: HealthScoreBadgeProps) {
  const getColor = () => {
    if (score >= 80) return theme.colors.success;
    if (score >= 60) return theme.colors.warning;
    return theme.colors.danger;
  };

  const sizeStyles = {
    sm: { width: 48, height: 48, fontSize: 16 },
    md: { width: 64, height: 64, fontSize: 22 },
    lg: { width: 80, height: 80, fontSize: 28 },
    xl: { width: 112, height: 112, fontSize: 40 },
  };

  const s = sizeStyles[size];

  return (
    <View style={[styles.container, { width: s.width, height: s.height }]}>
      <View style={[styles.circle, { borderColor: getColor() }]}>
        <Text style={[styles.score, { fontSize: s.fontSize, color: getColor() }]}>
          {score}
        </Text>
      </View>
      {!hideLabel ? <Text style={styles.label}>Score</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  circle: {
    width: "100%",
    height: "100%",
    borderRadius: 9999,
    borderWidth: 2.5,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  score: {
    fontWeight: "700",
  },
  label: {
    marginTop: theme.spacing.xs,
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
  },
});
