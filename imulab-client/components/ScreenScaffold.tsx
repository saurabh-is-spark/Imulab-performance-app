import type { ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { theme } from "../lib/theme";
import { AuroraBackground } from "./AuroraBackground";
import { AnimatedEntrance } from "./AnimatedEntrance";

interface ScreenScaffoldProps {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  edges?: Edge[];
}

export function ScreenScaffold({
  children,
  scroll = false,
  style,
  contentContainerStyle,
  edges = ["top", "left", "right"],
}: ScreenScaffoldProps) {
  if (scroll) {
    return (
      <SafeAreaView edges={edges} style={[styles.safeArea, style]}>
        <AuroraBackground />
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
          showsVerticalScrollIndicator={false}
        >
          <AnimatedEntrance>{children}</AnimatedEntrance>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, style]}>
      <AuroraBackground />
      <View style={[styles.fill, styles.content, contentContainerStyle]}>
        <AnimatedEntrance style={styles.fill}>{children}</AnimatedEntrance>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    paddingHorizontal: theme.layout.screenPadding,
  },
  scrollContent: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.xxl * 2.25,
  },
});
