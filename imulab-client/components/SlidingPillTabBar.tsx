import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { BottomTabBarHeightCallbackContext } from "@react-navigation/bottom-tabs";
import { getLabel } from "@react-navigation/elements";
import {
  CommonActions,
  NavigationContext,
  NavigationRouteContext,
} from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { FloatingTabBarBackground } from "./FloatingTabBarBackground";
import {
  premiumTabBarOptions,
  premiumTabBarStyle,
} from "../lib/tabBarStyles";
import { tabBarPillAnchorRouteName } from "../lib/tabBarAnchor";
import { theme } from "../lib/theme";
import { useSegments } from "expo-router";

/** Horizontal inset of the pill inside each tab slot */
const PILL_SLOT_INSET = 6;

const SPRING_SLIDE = {
  tension: 420,
  friction: 34,
  restDisplacementThreshold: 0.5,
  restSpeedThreshold: 0.5,
  useNativeDriver: true as const,
};

const SPRING_POP = {
  tension: 520,
  friction: 26,
  useNativeDriver: true as const,
};

const SPRING_FADE = {
  tension: 320,
  friction: 28,
  useNativeDriver: true as const,
};

function isRouteShownInTabBar(
  route: { key: string },
  descriptors: BottomTabBarProps["descriptors"]
): boolean {
  const o = descriptors[route.key].options;
  const href = (o as { href?: string | null }).href;
  if (href === null) return false;
  const item = StyleSheet.flatten(o.tabBarItemStyle);
  if (item && "display" in item && item.display === "none") return false;
  return true;
}

type SlidingTabPillProps = {
  width: number;
  opacity: Animated.Value;
  translateX: Animated.Value;
  scale: Animated.Value;
};

/** Neutral pill, no gold, no specular; selection is mostly motion + icon weight */
function SlidingTabPill({
  width,
  opacity,
  translateX,
  scale,
}: SlidingTabPillProps) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pillAnimated,
        {
          width,
          opacity,
          transform: [{ translateX }, { scale }],
        },
      ]}
    >
      <View style={styles.pillShadowShell}>
        <View style={styles.pillClip}>
          <View style={styles.pillFill} />
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * Custom tab bar: quiet frosted dock + sliding neutral pill (editorial; motion kept tactile).
 */
export function SlidingPillTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const segments = useSegments();

  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options ?? {};

  const mergedBarStyle = useMemo(
    () => [premiumTabBarStyle, focusedOptions.tabBarStyle],
    [focusedOptions.tabBarStyle]
  );

  const flatBar = StyleSheet.flatten(mergedBarStyle) as ViewStyle | undefined;

  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (mounted) setReduceMotion(v);
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const activeTint =
    focusedOptions.tabBarActiveTintColor ??
    premiumTabBarOptions.tabBarActiveTintColor;
  const inactiveTint =
    focusedOptions.tabBarInactiveTintColor ??
    premiumTabBarOptions.tabBarInactiveTintColor;
  const showLabel =
    focusedOptions.tabBarShowLabel ?? premiumTabBarOptions.tabBarShowLabel;
  const labelStyle = [
    premiumTabBarOptions.tabBarLabelStyle,
    focusedOptions.tabBarLabelStyle,
  ];
  const iconStyle = [
    premiumTabBarOptions.tabBarIconStyle,
    focusedOptions.tabBarIconStyle,
  ];
  const itemStyle = [
    premiumTabBarOptions.tabBarItemStyle,
    focusedOptions.tabBarItemStyle,
  ];

  const visibleRoutes = useMemo(() => {
    const v = state.routes.filter((r) => isRouteShownInTabBar(r, descriptors));
    if (v.length > 0) return v;
    return state.routes.filter((r) => descriptors[r.key].options.tabBarIcon);
  }, [state.routes, descriptors]);

  const activeKey = state.routes[state.index]?.key;
  const activeVisibleIndex = visibleRoutes.findIndex((r) => r.key === activeKey);

  const resolvedPillIndex = useMemo(() => {
    if (activeVisibleIndex >= 0) return activeVisibleIndex;
    const anchorName = tabBarPillAnchorRouteName(segments);
    if (!anchorName) return -1;
    return visibleRoutes.findIndex((r) => r.name === anchorName);
  }, [activeVisibleIndex, segments, visibleRoutes]);

  const [rowWidth, setRowWidth] = useState(0);

  const slotCount = visibleRoutes.length;
  const slotW =
    slotCount > 0 && rowWidth > 0 ? rowWidth / slotCount : 0;
  const pillW =
    slotW > 0 ? Math.max(slotW - PILL_SLOT_INSET * 2, 26) : 0;

  const translateX = useRef(new Animated.Value(0)).current;
  const pillOpacity = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const pillInitialized = useRef(false);

  useEffect(() => {
    pillInitialized.current = false;
  }, [slotCount]);

  const targetXPx =
    resolvedPillIndex >= 0 && slotW > 0
      ? resolvedPillIndex * slotW + PILL_SLOT_INSET
      : 0;

  useEffect(() => {
    if (resolvedPillIndex < 0 || slotW <= 0 || pillW <= 0) {
      Animated.timing(pillOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (!pillInitialized.current) {
      translateX.setValue(targetXPx);
      pillScale.setValue(1);
      pillInitialized.current = true;
      Animated.spring(pillOpacity, {
        toValue: 1,
        ...SPRING_FADE,
      }).start();
      return;
    }

    if (reduceMotion) {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: targetXPx,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(pillOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    pillScale.setValue(0.97);
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetXPx,
        ...SPRING_SLIDE,
      }),
      Animated.spring(pillScale, {
        toValue: 1,
        ...SPRING_POP,
      }),
      Animated.spring(pillOpacity, {
        toValue: 1,
        ...SPRING_FADE,
      }),
    ]).start();
  }, [
    resolvedPillIndex,
    targetXPx,
    slotW,
    pillW,
    reduceMotion,
    translateX,
    pillOpacity,
    pillScale,
  ]);

  if (flatBar && flatBar.display === "none") {
    return null;
  }

  const onRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setRowWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
  };

  const makeOnPress = (route: (typeof state.routes)[0], routeIndex: number) => {
    return () => {
      const focused = routeIndex === state.index;
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        if (Platform.OS !== "web") {
          void Haptics.selectionAsync();
        }
        navigation.dispatch({
          ...CommonActions.navigate(route),
          target: state.key,
        });
      }
    };
  };

  const makeOnLongPress = (route: (typeof state.routes)[0]) => () => {
    navigation.emit({
      type: "tabLongPress",
      target: route.key,
    });
  };

  return (
    <View
      style={flatBar}
      onLayout={(e) => onHeightChange?.(e.nativeEvent.layout.height)}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <FloatingTabBarBackground />
      </View>

      <View style={styles.inner}>
        <View style={styles.tabsRow} onLayout={onRowLayout}>
          {pillW > 0 && resolvedPillIndex >= 0 ? (
            <SlidingTabPill
              width={pillW}
              opacity={pillOpacity}
              translateX={translateX}
              scale={pillScale}
            />
          ) : null}

          {visibleRoutes.map((route, visibleIndex) => {
            const routeIndex = state.routes.findIndex((r) => r.key === route.key);
            const focused =
              resolvedPillIndex >= 0
                ? visibleIndex === resolvedPillIndex
                : state.index === routeIndex;
            const { options } = descriptors[route.key];
            const descriptor = descriptors[route.key];

            const label =
              typeof options.tabBarLabel === "function"
                ? options.tabBarLabel
                : getLabel(
                    { label: options.tabBarLabel, title: options.title },
                    route.name
                  );

            const color = focused ? activeTint : inactiveTint;
            const iconSize = focused ? 29 : 24;

            const iconEl =
              options.tabBarIcon?.({
                focused,
                color,
                size: iconSize,
              }) ?? null;

            const labelChildren =
              typeof options.tabBarLabel === "function"
                ? getLabel({ title: options.title }, route.name)
                : getLabel(
                    { label: options.tabBarLabel, title: options.title },
                    route.name
                  );

            const labelEl = !showLabel ? null : typeof label === "function" ? (
              label({
                focused,
                color,
                position: "below-icon",
                children: labelChildren,
              })
            ) : (
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  labelStyle,
                  { color },
                  !focused && styles.labelInactive,
                ]}
              >
                {label}
              </Text>
            );

            return (
              <NavigationContext.Provider
                key={route.key}
                value={descriptor.navigation}
              >
                <NavigationRouteContext.Provider value={route}>
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected: focused }}
                    accessibilityLabel={
                      options.tabBarAccessibilityLabel !== undefined
                        ? options.tabBarAccessibilityLabel
                        : Platform.OS === "ios"
                          ? `${typeof label === "string" ? label : labelChildren}, tab, ${visibleIndex + 1} of ${visibleRoutes.length}`
                          : undefined
                    }
                    testID={options.tabBarButtonTestID}
                    onPress={makeOnPress(route, routeIndex)}
                    onLongPress={makeOnLongPress(route)}
                    style={({ pressed }) =>
                      [
                        styles.tabPressable,
                        itemStyle,
                        pressed && styles.tabPressed,
                      ] as StyleProp<ViewStyle>
                    }
                  >
                    <View
                      style={
                        [styles.tabContent, iconStyle] as StyleProp<ViewStyle>
                      }
                    >
                      {iconEl}
                      {labelEl}
                    </View>
                  </Pressable>
                </NavigationRouteContext.Provider>
              </NavigationContext.Provider>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: {
    flex: 1,
    justifyContent: "center",
  },
  tabsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
    position: "relative",
  },
  pillAnimated: {
    position: "absolute",
    left: 0,
    top: 4,
    bottom: 4,
    zIndex: 0,
  },
  pillShadowShell: {
    flex: 1,
    borderRadius: theme.borderRadius.full,
    backgroundColor: "transparent",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
  pillClip: {
    flex: 1,
    borderRadius: theme.borderRadius.full,
    overflow: "hidden",
  },
  pillFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 255, 255, 0.055)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.09)",
  },
  tabPressable: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    minHeight: 44,
  },
  tabPressed: {
    opacity: 0.9,
  },
  tabContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.25,
    marginTop: 3,
  },
  labelInactive: {
    opacity: 0.72,
  },
});
