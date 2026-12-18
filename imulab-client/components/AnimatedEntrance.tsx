import { ReactNode, useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { theme } from "../lib/theme";

interface AnimatedEntranceProps {
  children: ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}

/** Ease-out-expo style, fast start, gentle settle (common in 2024+ system & product UI). */
const ENTRANCE_EASING = Easing.bezier(0.16, 1, 0.3, 1);

export function AnimatedEntrance({
  children,
  delay = 0,
  distance = 12,
  style,
}: AnimatedEntranceProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: theme.motion.entranceMs,
      delay,
      easing: ENTRANCE_EASING,
      useNativeDriver: true,
    });

    animation.start();
    return () => animation.stop();
  }, [delay, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [distance, 0],
  });

  return (
    <Animated.View style={[{ opacity: progress, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}
