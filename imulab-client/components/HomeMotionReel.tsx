import { Image } from "expo-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { theme } from "../lib/theme";

const FRAMES = [
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/675308fd5d9fbb2203efa3bc_hero-item-4.webp",
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/672914337010c3ffa4898cbf_Woman.webp",
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/6729143270ad56f3f5fa6adb_man.webp",
];

interface HomeMotionReelProps {
  height?: number;
}

export function HomeMotionReel({ height = 170 }: HomeMotionReelProps) {
  const [frameIndex, setFrameIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const nextIndex = useMemo(() => (frameIndex + 1) % FRAMES.length, [frameIndex]);

  useEffect(() => {
    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(fade, {
          toValue: 0.15,
          duration: 420,
          useNativeDriver: true,
        }),
        Animated.timing(fade, {
          toValue: 1,
          duration: 680,
          useNativeDriver: true,
        }),
      ]).start(() => setFrameIndex(nextIndex));
    }, 3200);

    return () => clearInterval(interval);
  }, [fade, nextIndex]);

  return (
    <View style={[styles.wrap, { height }]}>
      <Image source={{ uri: FRAMES[nextIndex] }} style={styles.frameUnder} contentFit="cover" />
      <Animated.View style={[styles.frameOverlay, { opacity: fade }]}>
        <Image source={{ uri: FRAMES[frameIndex] }} style={styles.frameOverlay} contentFit="cover" />
      </Animated.View>
      <View style={styles.overlay} />
      <View style={styles.content}>
        <View style={styles.livePill}>
          <Text style={styles.livePillText}>MOTION REEL</Text>
        </View>
        <Text style={styles.title}>Inside IMULAB</Text>
        <Text style={styles.subtitle}>From lab insight to coach-ready recommendations.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: theme.borderRadius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardSecondary,
    marginBottom: theme.spacing.lg,
  },
  frameUnder: {
    ...StyleSheet.absoluteFillObject,
  },
  frameOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 10, 16, 0.54)",
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    padding: theme.spacing.lg,
  },
  livePill: {
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(197, 166, 117, 0.55)",
    backgroundColor: "rgba(197, 166, 117, 0.15)",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    marginBottom: theme.spacing.sm,
  },
  livePillText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
    lineHeight: 18,
  },
});

