import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { knit } from "./tokens";

const tabs = [
  { name: "Home", href: "/" },
  { name: "Plan", href: "/performance-plan" },
  { name: "Community", href: "/community" },
  { name: "You", href: "/you" },
] as const;
type TabName = (typeof tabs)[number]["name"];

/** Screens that belong to a tab other than Home. Everything else sits under Home. */
const owner: Record<string, TabName> = {
  "performance-plan": "Plan", plans: "Plan", "retest-calendar": "Plan",
  community: "Community",
  you: "You", profile: "You", "profile-edit": "You", "profile-preview": "You", "health-details": "You", settings: "You", "consent-center": "You", "share-results": "You",
  coach: "You", "coach-history": "You", "garmin-debug": "You",
};

const HEIGHT = 48;
const GAP = 13;

/** Space the bar takes from the bottom of the screen, including the gap above it. */
export function useTabBarSpace() {
  return Math.max(useSafeAreaInsets().bottom, GAP) + HEIGHT + GAP;
}

export function KnitTabBar({ state }: BottomTabBarProps) {
  const router = useRouter();
  const bottom = Math.max(useSafeAreaInsets().bottom, GAP);
  const route = state.routes[state.index]?.name ?? "index";
  if (route === "onboarding") return null;
  const active = owner[route] ?? "Home";
  return (
    <View style={[styles.bar, { bottom }]} accessibilityRole="tablist">
      {tabs.map(tab => {
        const selected = tab.name === active;
        return (
          <Pressable key={tab.name} style={styles.item} onPress={() => router.navigate(tab.href as never)} accessibilityRole="tab" aria-selected={selected}>
            <Text style={[styles.text, selected && styles.selected]} maxFontSizeMultiplier={1.3}>{tab.name}</Text>
            {selected ? <View style={styles.mark} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", left: knit.gutter, right: knit.gutter, height: HEIGHT, borderRadius: 15, backgroundColor: knit.ink, flexDirection: "row" },
  item: { flex: 1, alignItems: "center", justifyContent: "center" },
  text: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 11.5 },
  selected: { color: knit.white },
  mark: { position: "absolute", bottom: 6, width: 26, height: 2, borderRadius: 1, backgroundColor: knit.gold },
});
