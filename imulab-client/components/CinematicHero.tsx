import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { theme } from "../lib/theme";

interface CinematicHeroProps {
  imageUrl: string;
  title: string;
  subtitle: string;
  height?: number;
}

export function CinematicHero({
  imageUrl,
  title,
  subtitle,
  height = 230,
}: CinematicHeroProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 9000,
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 9000,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.08],
  });

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const sweepX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-260, 260],
  });

  return (
    <View style={[styles.container, { height }]}>
      <Animated.Image
        source={{ uri: imageUrl }}
        style={[styles.image, { transform: [{ scale }, { translateY }] }]}
      />
      <View style={styles.overlay} />
      <View style={styles.topGlow} />
      <Animated.View
        style={[
          styles.sweep,
          {
            transform: [{ translateX: sweepX }, { rotate: "12deg" }],
          },
        ]}
      />
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: theme.borderRadius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardSecondary,
  },
  image: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3, 10, 16, 0.56)",
  },
  topGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(69, 133, 166, 0.13)",
  },
  sweep: {
    position: "absolute",
    top: -24,
    bottom: -24,
    width: 90,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    padding: theme.spacing.lg,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    lineHeight: 20,
  },
});
