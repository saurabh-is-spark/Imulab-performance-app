import type { BottomTabBarProps } from "expo-router/js-tabs";
import { BlurView } from "expo-blur";
import { Redirect, Tabs } from "expo-router";
import { Platform, StyleSheet, View, type ColorValue } from "react-native";
import { AnimatedTabIcon } from "../../../components/AnimatedTabIcon";
import { SlidingPillTabBar } from "../../../components/SlidingPillTabBar";
import {
  premiumTabBarOptions,
  partnerTabIcons,
} from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import { useAuth } from "../../../auth/AuthContext";
import { homeRouteForRole } from "../../../lib/roleRouting";

/** Frosted nav bar, same editorial language as the floating tab dock */
function PartnerTabHeaderBackground() {
  if (Platform.OS === "web") {
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "rgba(12, 12, 12, 0.94)",
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.colors.editorialGlassBorderSoft,
          },
        ]}
      />
    );
  }
  const { ios, android } = theme.editorial.headerBlurIntensity;
  const intensity = Platform.OS === "ios" ? ios : android;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "rgba(255, 255, 255, 0.035)",
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.colors.editorialGlassBorderSoft,
          },
        ]}
      />
    </View>
  );
}

function getPartnerTabIcon(routeName: string, focused: boolean, color: ColorValue, size: number) {
  const icons = partnerTabIcons[routeName];
  const name = (icons && (focused ? icons.active : icons.inactive)) ?? "ellipse-outline";
  const iconSize = focused ? Math.round(size * 1.12) : Math.round(size * 0.96);
  return (
    <AnimatedTabIcon name={name} size={iconSize} color={color} focused={focused} />
  );
}

export default function PartnerLayout() {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role !== "partner") {
    return <Redirect href={homeRouteForRole(user.role)} />;
  }

  return (
    <Tabs
      tabBar={(props: BottomTabBarProps) => <SlidingPillTabBar {...props} />}
      screenOptions={{
        ...premiumTabBarOptions,
        headerTransparent: true,
        headerBackground: () => <PartnerTabHeaderBackground />,
        headerStyle: {
          backgroundColor: "transparent",
        },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: {
          fontWeight: "600",
          fontSize: 17,
          letterSpacing: theme.letterSpacing.label,
          color: theme.colors.text,
        },
        animation: "shift",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ focused, color, size }) =>
            getPartnerTabIcon("index", focused, color, size),
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          title: "Clients",
          tabBarIcon: ({ focused, color, size }) =>
            getPartnerTabIcon("clients", focused, color, size),
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: "Products",
          tabBarIcon: ({ focused, color, size }) =>
            getPartnerTabIcon("products", focused, color, size),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused, color, size }) =>
            getPartnerTabIcon("settings", focused, color, size),
        }}
      />
      <Tabs.Screen
        name="retest-alerts"
        options={{
          title: "Retest Alerts",
          href: null,
        }}
      />
    </Tabs>
  );
}
