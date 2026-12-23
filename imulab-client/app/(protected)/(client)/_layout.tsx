import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Redirect, Tabs, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View, type ColorValue } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { AppLaunchScreen } from "../../../components/AppLaunchScreen";
import { AnimatedTabIcon } from "../../../components/AnimatedTabIcon";
import { AskJamesHeaderButton } from "../../../components/AskJamesHeaderButton";
import { ClientBackHeaderButton } from "../../../components/ClientBackHeaderButton";
import { SlidingPillTabBar } from "../../../components/SlidingPillTabBar";
import {
  premiumTabBarOptions,
  clientTabIcons,
} from "../../../lib/tabBarStyles";
import { theme } from "../../../lib/theme";
import { homeRouteForRole } from "../../../lib/roleRouting";
import { isClientOnboardingComplete, isOnboardingCompleteCached } from "../../../services/clientOnboarding";
import {
  SKIP_CLIENT_EMAIL,
  seedSkipClientOnboardingIfNeeded,
} from "../../../services/skipClientOnboarding";

function getClientTabIcon(routeName: string, focused: boolean, color: ColorValue, size: number) {
  const icons = clientTabIcons[routeName];
  const name = (icons && (focused ? icons.active : icons.inactive)) ?? "ellipse-outline";
  const iconSize = focused ? Math.round(size * 1.12) : Math.round(size * 0.96);
  return (
    <AnimatedTabIcon name={name} size={iconSize} color={color} focused={focused} />
  );
}

export default function ClientTabsLayout() {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [setupComplete, setSetupComplete] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSetup() {
      if (!user || user.role !== "client") {
        if (!active) return;
        setSetupComplete(true);
        setCheckingSetup(false);
        return;
      }

      const isSkipDemo =
        user.email?.trim().toLowerCase() === SKIP_CLIENT_EMAIL.toLowerCase();
      if (isSkipDemo) {
        try {
          await seedSkipClientOnboardingIfNeeded(user);
        } catch {
          // Demo account: still allow tabs if secure storage is flaky (profile may be partial).
        }
        if (!active) return;
        setSetupComplete(true);
        setCheckingSetup(false);
        return;
      }

      const complete = await isClientOnboardingComplete(user.id);
      if (!active) return;

      setSetupComplete(complete);
      setCheckingSetup(false);
    }

    void checkSetup();
    return () => {
      active = false;
    };
  }, [pathname, user]);

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role !== "client") {
    return <Redirect href={homeRouteForRole(user.role)} />;
  }

  const onSetupRoute =
    pathname === "/onboarding" ||
    pathname?.endsWith("/onboarding") ||
    (pathname?.includes("/onboarding") ?? false);

  const cachedComplete =
    user.role === "client" && isOnboardingCompleteCached(user.id);
  const gateComplete = setupComplete || cachedComplete;

  if (checkingSetup && !cachedComplete) {
    return <AppLaunchScreen subtitle="Preparing your setup..." />;
  }

  if (!gateComplete && !onSetupRoute) {
    return <Redirect href="/onboarding" />;
  }

  if (gateComplete && onSetupRoute) {
    return <Redirect href="/" />;
  }

  return (
    <Tabs
      tabBar={(props: BottomTabBarProps) => {
        const focusedName = props.state.routes[props.state.index]?.name;
        if (focusedName === "onboarding") return null;
        return <SlidingPillTabBar {...props} />;
      }}
      screenOptions={{
        ...premiumTabBarOptions,
        headerStyle: { backgroundColor: theme.colors.background },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: {
          fontWeight: "600",
          fontSize: 17,
          letterSpacing: theme.letterSpacing.label,
        },
        animation: "shift",
        headerLeft: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <AskJamesHeaderButton />
          </View>
        ),
        headerRight: () => (
          <Pressable
            onPress={signOut}
            style={({ pressed }) => ({
              paddingHorizontal: 16,
              paddingVertical: 8,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              style={{
                color: theme.colors.textMuted,
                fontSize: 14,
                fontWeight: "500",
              }}
            >
              Sign out
            </Text>
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused, color, size }) =>
            getClientTabIcon("index", focused, color, size),
        }}
      />
      <Tabs.Screen
        name="results"
        options={{
          title: "Blood Test Results",
          tabBarIcon: ({ focused, color, size }) =>
            getClientTabIcon("results", focused, color, size),
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          href: null,
          title: "James",
          headerLeft: () => <ClientBackHeaderButton />,
        }}
      />
      <Tabs.Screen
        name="coach-history"
        options={{ href: null, title: "Coach History" }}
      />
      <Tabs.Screen
        name="stack"
        options={{
          /** Hub for practitioner-led programme: care items today; room for diet / training later */
          title: "Your plan",
          tabBarIcon: ({ focused, color, size }) =>
            getClientTabIcon("stack", focused, color, size),
        }}
      />
      <Tabs.Screen name="plans" options={{ href: null, title: "Care plan" }} />
      <Tabs.Screen
        name="link-partner"
        options={{ href: null, title: "Link" }}
      />
      <Tabs.Screen
        name="profile"
        options={{ href: null, title: "Profile" }}
      />

      <Tabs.Screen
        name="panel/[id]"
        options={{ href: null, title: "Blood Test" }}
      />
      <Tabs.Screen
        name="consent-center"
        options={{ href: null, title: "Data Sharing & Consent" }}
      />
      <Tabs.Screen
        name="order-blood-test"
        options={{ href: null, title: "Order Blood Test" }}
      />
      <Tabs.Screen
        name="device-health"
        options={{ href: null, title: "Device Health" }}
      />
      <Tabs.Screen
        name="retest-calendar"
        options={{ href: null, title: "Retest Calendar" }}
      />
      <Tabs.Screen
        name="share-results"
        options={{ href: null, title: "Share Results" }}
      />
      <Tabs.Screen
        name="garmin-debug"
        options={{ href: null, title: "Garmin Debug" }}
      />
      <Tabs.Screen
        name="profile-preview"
        options={{ href: null, title: "Profile Preview" }}
      />
      <Tabs.Screen
        name="onboarding"
        options={{
          href: null,
          title: "Set Up",
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
    </Tabs>
  );
}
