import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { theme } from "../lib/theme";

export function AuroraBackground() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [progress]);

  const transforms = useMemo(
    () => ({
      orbOne: {
        transform: [
          {
            translateX: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [-8, 16],
            }),
          },
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 12],
            }),
          },
          {
            scale: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 1.05],
            }),
          },
        ],
      },
      orbTwo: {
        transform: [
          {
            translateX: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [10, -14],
            }),
          },
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -10],
            }),
          },
        ],
      },
      orbThree: {
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 8],
            }),
          },
        ],
      },
    }),
    [progress]
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.orb, styles.orbOne, transforms.orbOne]} />
      <Animated.View style={[styles.orb, styles.orbTwo, transforms.orbTwo]} />
      <Animated.View style={[styles.orb, styles.orbThree, transforms.orbThree]} />
      <View style={styles.vignette} />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: "absolute",
    borderRadius: theme.borderRadius.full,
  },
  orbOne: {
    width: 240,
    height: 240,
    top: -60,
    left: -70,
    backgroundColor: theme.colors.orbA,
  },
  orbTwo: {
    width: 220,
    height: 220,
    top: 120,
    right: -70,
    backgroundColor: theme.colors.orbB,
  },
  orbThree: {
    width: 180,
    height: 180,
    bottom: -40,
    left: 80,
    backgroundColor: theme.colors.orbC,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(6, 6, 6, 0.78)",
  },
});
