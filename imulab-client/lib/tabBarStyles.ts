import { Platform, StyleSheet } from "react-native";
import { theme } from "./theme";

/**
 * Floating tab bar, transparent fill; soft shadow only (editorial, not “lifted glass”).
 */
export const premiumTabBarStyle = {
  position: "absolute" as const,
  bottom: Platform.OS === "ios" ? 28 : 22,
  left: theme.layout.screenPadding - 4,
  right: theme.layout.screenPadding - 4,
  height: 72,
  borderRadius: theme.borderRadius.md,
  backgroundColor: "transparent",
  borderTopWidth: 0,
  borderWidth: 0,
  paddingBottom: 0,
  paddingTop: 8,
  elevation: Platform.OS === "android" ? 6 : 0,
  ...(Platform.OS === "ios"
    ? {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 16,
      }
    : {}),
};

/** Extra padding needed for content above the floating tab bar */
export const TAB_BAR_BOTTOM_PADDING = 108;

export const premiumTabBarOptions = {
  tabBarStyle: premiumTabBarStyle,
  /** Monochrome tabs, motion + selection read through position, not gold chrome */
  tabBarActiveTintColor: "rgba(250, 250, 250, 0.96)",
  tabBarInactiveTintColor: "rgba(255, 255, 255, 0.26)",
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: "600" as const,
    letterSpacing: 0.2,
    marginTop: 2,
  },
  tabBarIconStyle: {
    marginTop: 0,
  },
  tabBarItemStyle: {
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  tabBarShowLabel: false,
};

/**
 * Solid Ionicons only (no -outline). Active vs inactive uses the same glyph + tint from the tab bar.
 */
export const clientTabIcons: Record<string, { active: string; inactive: string }> = {
  index: { active: "home", inactive: "home" },
  results: { active: "flask", inactive: "flask" },
  coach: { active: "chatbubbles", inactive: "chatbubbles" },
  stack: { active: "layers", inactive: "layers" },
  "link-partner": { active: "link", inactive: "link" },
  profile: { active: "person", inactive: "person" },
};

export const partnerTabIcons: Record<string, { active: string; inactive: string }> = {
  index: { active: "grid", inactive: "grid" },
  clients: { active: "people", inactive: "people" },
  products: { active: "cube", inactive: "cube" },
  settings: { active: "settings", inactive: "settings" },
};
