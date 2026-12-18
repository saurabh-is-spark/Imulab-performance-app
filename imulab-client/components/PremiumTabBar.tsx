import * as Haptics from "expo-haptics";
import { useCallback, useRef } from "react";
import { Animated, Platform } from "react-native";
import { PlatformPressable } from "@react-navigation/elements";
import type { BottomTabBarButtonProps } from "@react-navigation/bottom-tabs";

/**
 * Tab bar button with haptic feedback + light press scale (for custom layouts).
 */
export function TabBarButtonWithHaptics(props: BottomTabBarButtonProps) {
  const { onPress, children, style, ...rest } = props;
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = useCallback(
    (e: Parameters<NonNullable<typeof onPress>>[0]) => {
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      onPress?.(e);
    },
    [onPress]
  );

  const handlePressIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: 0.94,
      tension: 300,
      friction: 22,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      tension: 280,
      friction: 20,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  return (
    <PlatformPressable
      {...rest}
      style={style}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
    </PlatformPressable>
  );
}
