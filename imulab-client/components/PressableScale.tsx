import * as Haptics from "expo-haptics";
import { ReactNode, useCallback, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

interface PressableScaleProps extends Omit<PressableProps, "children"> {
  children: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  pressedScale?: number;
  haptics?: boolean;
}

export function PressableScale({
  children,
  containerStyle,
  pressedScale = 0.98,
  haptics = true,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = useCallback(
    (toValue: number) => {
      Animated.spring(scale, {
        toValue,
        tension: 220,
        friction: 20,
        useNativeDriver: true,
      }).start();
    },
    [scale]
  );

  const handlePressIn = useCallback(
    (event: Parameters<NonNullable<typeof onPressIn>>[0]) => {
      animateTo(pressedScale);
      onPressIn?.(event);
    },
    [animateTo, onPressIn, pressedScale]
  );

  const handlePressOut = useCallback(
    (event: Parameters<NonNullable<typeof onPressOut>>[0]) => {
      animateTo(1);
      onPressOut?.(event);
    },
    [animateTo, onPressOut]
  );

  const handlePress = useCallback(
    (event: Parameters<NonNullable<typeof onPress>>[0]) => {
      if (haptics && Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      onPress?.(event);
    },
    [haptics, onPress]
  );

  return (
    <Pressable
      {...rest}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
