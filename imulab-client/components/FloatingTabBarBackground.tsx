import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View } from "react-native";
import { theme } from "../lib/theme";

/** Tighter radius reads more “print / editorial” than a bubbly dock */
const RADIUS = theme.borderRadius.md;

/**
 * Minimal frosted strip: lighter blur, almost no chrome, magazine / editorial tone.
 */
export function FloatingTabBarBackground() {
  if (Platform.OS === "web") {
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: RADIUS,
            backgroundColor: "rgba(24, 24, 24, 0.86)",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: "rgba(255, 255, 255, 0.05)",
          },
        ]}
      />
    );
  }

  const intensity = Platform.OS === "ios" ? 38 : 28;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: RADIUS, overflow: "hidden" }]}
    >
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "rgba(255, 255, 255, 0.04)",
            borderRadius: RADIUS,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: "rgba(255, 255, 255, 0.06)",
          },
        ]}
      />
    </View>
  );
}
