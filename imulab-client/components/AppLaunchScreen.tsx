import { Image } from "expo-image";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { entryFabric, knit } from "../features/knit/tokens";

/** Shown while the app checks for a saved session or setup. Uses only artwork inside the app. */
export function AppLaunchScreen({ subtitle }: { subtitle?: string }) {
  return (
    <View style={styles.root}>
      <Image source={entryFabric.art} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Text style={styles.brand} accessibilityRole="header">IMULAB</Text>
      <ActivityIndicator color={knit.muted} accessibilityLabel={subtitle ?? "Loading"} />
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18, backgroundColor: knit.night },
  brand: { color: knit.white, fontFamily: knit.fonts.regular, fontSize: 26, letterSpacing: 6, marginRight: -6 },
  subtitle: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 13 },
});
