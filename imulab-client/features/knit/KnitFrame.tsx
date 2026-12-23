import { Image } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { entryFabric, knit } from "./tokens";

/** Full-screen fabric behind a screen's own content. */
export function KnitFrame({ children, contentStyle, shade = 0.25 }: { children: ReactNode; contentStyle?: StyleProp<ViewStyle>; shade?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Image source={entryFabric.art} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: knit.night, opacity: shade }]} />
      <View style={[styles.content, contentStyle, { paddingTop: insets.top + 6 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: knit.night },
  content: { flex: 1, paddingHorizontal: 22 },
});
