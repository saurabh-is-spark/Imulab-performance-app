import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Animated, type ColorValue } from "react-native";

interface AnimatedTabIconProps {
  name: string;
  color: ColorValue;
  size: number;
  focused: boolean;
}

export function AnimatedTabIcon({
  name,
  color,
  size,
  focused,
}: AnimatedTabIconProps) {
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: focused ? 1 : 0,
      tension: 240,
      friction: 16,
      useNativeDriver: true,
    }).start();
  }, [focused, progress]);

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1.05],
  });

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, -0.5],
  });

  return (
    <Animated.View style={{ transform: [{ scale }, { translateY }] }}>
      <Ionicons name={name as never} size={size} color={color as string} />
    </Animated.View>
  );
}
