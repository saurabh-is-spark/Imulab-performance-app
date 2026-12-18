import { Image } from "expo-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { HOME_OPENING_VIDEO_URL } from "../lib/openingVideoSource";
import { theme } from "../lib/theme";

interface AppLaunchScreenProps {
  title?: string;
  subtitle?: string;
  showBranding?: boolean;
}

const FRAMES = [
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/672914337010c3ffa4898cbf_Woman.webp",
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/6729143270ad56f3f5fa6adb_man.webp",
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/675308fd5d9fbb2203efa3bc_hero-item-4.webp",
];

const AnimatedImage = Animated.createAnimatedComponent(Image);

export function AppLaunchScreen({
  title = "IMULAB PERFORMANCE",
  subtitle = "Preparing your secure medical workspace",
  showBranding = true,
}: AppLaunchScreenProps) {
  const [frameIndex, setFrameIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;

  const useVideo = HOME_OPENING_VIDEO_URL.trim().length > 0;
  const videoPlayer = useVideoPlayer(useVideo ? HOME_OPENING_VIDEO_URL : null, (player) => {
    player.loop = true;
    player.muted = true;
    player.playbackRate = 1;
    player.preservesPitch = true;
    player.play();
  });
  const nextIndex = useMemo(() => (frameIndex + 1) % FRAMES.length, [frameIndex]);

  useEffect(() => {
    if (useVideo) return;

    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(fade, {
          toValue: 0.08,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fade, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => setFrameIndex((prev) => (prev + 1) % FRAMES.length));
    }, 2300);

    return () => clearInterval(interval);
  }, [fade, useVideo]);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [drift]);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 3200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [sweep]);

  const scale = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [1.04, 1.1],
  });

  const translateY = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const sweepX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-320, 360],
  });

  return (
    <View style={styles.container}>
      {useVideo ? (
        <VideoView
          player={videoPlayer}
          style={styles.videoBase}
          contentFit="cover"
          nativeControls={false}
        />
      ) : (
        <>
          <Image source={{ uri: FRAMES[nextIndex] }} style={styles.imageBase} contentFit="cover" />
          <Animated.View style={[styles.imageOverlay, { opacity: fade }]}>
            <AnimatedImage
              source={{ uri: FRAMES[frameIndex] }}
              style={[styles.imageBase, { transform: [{ scale }, { translateY }] }]}
              contentFit="cover"
              transition={120}
            />
          </Animated.View>
        </>
      )}

      {!useVideo ? (
        <>
          <View style={styles.darkOverlay} />
          <View style={styles.brandTint} />
          <Animated.View
            style={[
              styles.lightSweep,
              {
                transform: [{ translateX: sweepX }, { rotate: "13deg" }],
              },
            ]}
          />
        </>
      ) : null}

      {showBranding ? (
        <View style={styles.content}>
          <Text style={styles.eyebrow}>IMULAB</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <View style={styles.dotRow}>
            <View style={styles.dot} />
            <View style={[styles.dot, styles.dotMid]} />
            <View style={styles.dot} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  videoBase: {
    ...StyleSheet.absoluteFillObject,
  },
  imageBase: {
    ...StyleSheet.absoluteFillObject,
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3, 10, 16, 0.58)",
  },
  brandTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(49, 88, 109, 0.18)",
  },
  lightSweep: {
    position: "absolute",
    top: -24,
    bottom: -24,
    width: 96,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
  },
  content: {
    paddingHorizontal: theme.spacing.xl,
    alignItems: "center",
  },
  eyebrow: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 1.4,
    textAlign: "center",
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.md,
    textAlign: "center",
  },
  dotRow: {
    marginTop: theme.spacing.lg,
    flexDirection: "row",
    gap: theme.spacing.sm,
    alignItems: "center",
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "rgba(197, 166, 117, 0.52)",
  },
  dotMid: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(197, 166, 117, 0.88)",
  },
});
