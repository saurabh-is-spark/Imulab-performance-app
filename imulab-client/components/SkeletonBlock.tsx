import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { theme } from "../lib/theme";

interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shimmer skeleton, sweeping highlight (consumer-app loading pattern vs flat pulse).
 */
export function SkeletonBlock({
  width = "100%",
  height = 12,
  radius = 10,
  style,
}: SkeletonBlockProps) {
  const pulse = useRef(new Animated.Value(0.4)).current;
  const sweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.85,
          duration: 900,
          easing: Easing.bezier(0.4, 0, 0.2, 1),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 900,
          easing: Easing.bezier(0.4, 0, 0.2, 1),
          useNativeDriver: true,
        }),
      ])
    );

    const sweepLoop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1650,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      })
    );

    pulseLoop.start();
    sweepLoop.start();
    return () => {
      pulseLoop.stop();
      sweepLoop.stop();
    };
  }, [pulse, sweep]);

  const translateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 280],
  });

  return (
    <View style={[{ width, height, borderRadius: radius, overflow: "hidden" }, style]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: theme.colors.borderSubtle,
            opacity: pulse,
            borderRadius: radius,
          },
        ]}
      />
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: "42%",
          borderRadius: radius,
          opacity: pulse,
          transform: [{ translateX }],
          backgroundColor: "rgba(255, 255, 255, 0.14)",
        }}
      />
    </View>
  );
}
