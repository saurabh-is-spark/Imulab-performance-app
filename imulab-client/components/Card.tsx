import { Platform, StyleSheet, View, type ViewProps } from "react-native";
import { theme } from "../lib/theme";

interface CardProps extends ViewProps {
  variant?: "default" | "elevated";
}

/** Subtle lift on default cards, depth without heavy chrome (iOS Human Interface-style layering). */
const cardAmbient = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
  },
  android: { elevation: 3 },
  default: {},
});

export function Card({ variant = "default", style, ...props }: CardProps) {
  return (
    <View
      style={[styles.card, variant === "default" && cardAmbient, variant === "elevated" && styles.elevated, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.layout.cardPadding,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.borderSubtle,
    borderTopColor: "rgba(255, 255, 255, 0.055)",
    overflow: Platform.OS === "ios" ? "visible" : "hidden",
  },
  elevated: {
    backgroundColor: theme.colors.card,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 12,
  },
});
