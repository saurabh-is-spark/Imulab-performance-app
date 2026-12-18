import { StyleSheet, Text, View, type ViewStyle } from "react-native";
import { theme } from "../lib/theme";

const DEFAULT_MESSAGE =
  "For wellness tracking only. Always speak with a healthcare professional about your results.";

export function WellnessDisclaimer({
  style,
  message,
}: {
  style?: ViewStyle;
  /** Override default client-facing wellness line (e.g. partner plan copy from imulabPulse). */
  message?: string;
}) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.dot} />
      <Text style={styles.text}>{message ?? DEFAULT_MESSAGE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceDark,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primary,
    opacity: 0.5,
  },
  text: {
    flex: 1,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
  },
});

