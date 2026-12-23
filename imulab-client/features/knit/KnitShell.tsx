import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KnitTag } from "./KnitParts";
import { useTabBarSpace } from "./KnitTabBar";
import { knit, type Fabric } from "./tokens";

type Props = {
  fabric: Fabric;
  /** Section label above the title. Defaults to the fabric's name. */
  section?: string;
  title: string;
  subtitle?: string;
  /** Leave out on a tab's own first screen. */
  back?: { label: string; href: string };
  search?: boolean;
  /** Turn off outside the signed-in tabs. */
  tabs?: boolean;
  /** Stays in place at the foot of the panel while the content scrolls. */
  footer?: ReactNode;
  children?: ReactNode;
};

/** The frame every screen shares: fabric around the edge and a dark reading panel above the tab bar. */
export function KnitShell({ fabric, section, title, subtitle, back, search = true, tabs = true, footer, children }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const tabBarSpace = useTabBarSpace();

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Image source={fabric.art} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
      <Text style={[styles.brand, { marginTop: insets.top + 6 }]} maxFontSizeMultiplier={1.3}>IMULAB</Text>
      <View style={[styles.panel, { marginBottom: tabs ? tabBarSpace : Math.max(insets.bottom, knit.gutter) }]}>
        <View style={styles.bar}>
          {back ? (
            <Pressable style={styles.tool} onPress={() => router.navigate(back.href as never)} accessibilityRole="button" accessibilityLabel={`Back to ${back.label}`}>
              <Ionicons name="chevron-back" size={18} color={knit.muted} />
              <Text style={styles.toolText}>{back.label}</Text>
            </Pressable>
          ) : <View />}
          {search ? (
            <Pressable style={styles.tool} onPress={() => router.push("/search" as never)} accessibilityRole="button" accessibilityLabel="Search genes and markers">
              <Text style={styles.toolText}>Search</Text>
              <Ionicons name="search-outline" size={17} color={knit.muted} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(320)}>
            <KnitTag color={fabric.accent}>{section ?? fabric.name}</KnitTag>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            <View style={styles.body}>{children}</View>
          </Animated.View>
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: knit.night },
  shade: { backgroundColor: "rgba(0, 0, 0, 0.25)" },
  brand: { marginLeft: 28, height: 30, color: knit.white, fontFamily: knit.fonts.regular, fontSize: 15, letterSpacing: 2.6 },
  panel: { flex: 1, marginHorizontal: knit.gutter, borderRadius: 26, backgroundColor: knit.ink, overflow: "hidden" },
  bar: { minHeight: knit.touch, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: knit.inset },
  tool: { minHeight: knit.touch, flexDirection: "row", alignItems: "center", gap: 7 },
  toolText: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 12 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: knit.inset, paddingTop: 14, paddingBottom: 20 },
  title: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 31, lineHeight: 38, marginTop: 14 },
  subtitle: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 12.4, lineHeight: 18, marginTop: 8 },
  body: { marginTop: 16, gap: 0 },
  footer: { paddingHorizontal: 9, paddingBottom: 4, paddingTop: 6 },
});
