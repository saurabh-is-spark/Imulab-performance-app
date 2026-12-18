import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { theme } from "../lib/theme";

const PILL_INSET = 5;
const TRACK_RADIUS = theme.borderRadius.md;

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

export type EditorialPillTab<T extends string = string> = {
  value: T;
  label: string;
};

export type EditorialPillTabsProps<T extends string> = {
  tabs: readonly EditorialPillTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Small caps line above the track (magazine kicker) */
  kicker?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Track must read clearly on `theme.colors.card` (#171717), the tab bar sits on the
 * page chrome; here we need a darker “well” so the control doesn’t disappear into the card.
 */
function TrackBackground() {
  const rim = {
    borderRadius: TRACK_RADIUS,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.14)",
  } as const;

  if (Platform.OS === "web") {
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            ...rim,
            backgroundColor: "rgba(6, 6, 8, 0.96)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
          },
        ]}
      />
    );
  }

  const intensity = Platform.OS === "ios" ? 42 : 32;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: TRACK_RADIUS, overflow: "hidden" }]}
    >
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            ...rim,
            backgroundColor: "rgba(0, 0, 0, 0.45)",
          },
        ]}
      />
    </View>
  );
}

type SlidingPillProps = {
  width: number;
  opacity: Animated.Value;
  translateX: Animated.Value;
  scale: Animated.Value;
};

function SlidingSelectionPill({ width, opacity, translateX, scale }: SlidingPillProps) {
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

/** In-content segmented control: same frosted track + sliding pill as the main tab bar. */
export function EditorialPillTabs<T extends string>({
  tabs,
  value,
  onChange,
  kicker,
  style,
  testID,
}: EditorialPillTabsProps<T>) {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (mounted) setReduceMotion(v);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const activeIndex = useMemo(() => {
    const i = tabs.findIndex((t) => t.value === value);
    return i >= 0 ? i : 0;
  }, [tabs, value]);

  const [rowWidth, setRowWidth] = useState(0);
  const slotCount = tabs.length;
  const slotW = slotCount > 0 && rowWidth > 0 ? rowWidth / slotCount : 0;
  const pillW = slotW > 0 ? Math.max(slotW - PILL_INSET * 2, 24) : 0;

  const translateX = useRef(new Animated.Value(0)).current;
  const pillOpacity = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const pillInitialized = useRef(false);

  useEffect(() => {
    pillInitialized.current = false;
  }, [slotCount]);

  const targetXPx =
    activeIndex >= 0 && slotW > 0 ? activeIndex * slotW + PILL_INSET : 0;

  useEffect(() => {
    if (activeIndex < 0 || slotW <= 0 || pillW <= 0) {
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
  }, [activeIndex, targetXPx, slotW, pillW, reduceMotion, translateX, pillOpacity, pillScale]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setRowWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
  };

  const activeTint = "rgba(250, 250, 250, 0.96)";
  const inactiveTint = "rgba(255, 255, 255, 0.42)";

  if (tabs.length === 0) {
    return null;
  }

  return (
    <View style={[styles.wrap, style]} testID={testID}>
      {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
      <View style={styles.track}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <TrackBackground />
        </View>
        <View style={styles.tabsRow} onLayout={onRowLayout}>
          {pillW > 0 && activeIndex >= 0 ? (
            <SlidingSelectionPill
              width={pillW}
              opacity={pillOpacity}
              translateX={translateX}
              scale={pillScale}
            />
          ) : null}
          {tabs.map((tab, index) => {
            const focused = index === activeIndex;
            return (
              <Pressable
                key={String(tab.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                onPress={() => {
                  if (tab.value !== value) {
                    if (Platform.OS !== "web") {
                      void Haptics.selectionAsync();
                    }
                    onChange(tab.value);
                  }
                }}
                style={({ pressed }) => [styles.tabPressable, pressed && styles.tabPressed]}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                  style={[
                    styles.tabLabel,
                    { color: focused ? activeTint : inactiveTint },
                    !focused && styles.tabLabelMuted,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "stretch",
    width: "100%",
  },
  kicker: {
    fontSize: theme.editorial.kickerSize,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: theme.editorial.kickerColor,
    marginBottom: theme.spacing.sm,
  },
  track: {
    width: "100%",
    borderRadius: TRACK_RADIUS,
    minHeight: 48,
    overflow: "hidden",
    justifyContent: "center",
  },
  tabsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    position: "relative",
    minHeight: 48,
  },
  pillAnimated: {
    position: "absolute",
    left: 0,
    top: 5,
    bottom: 5,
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
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  tabPressable: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    paddingHorizontal: 4,
    minHeight: 48,
  },
  tabPressed: {
    opacity: 0.88,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.2,
    textAlign: "center",
  },
  tabLabelMuted: {
    opacity: 0.85,
  },
});
