import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useAuth } from "../../auth/AuthContext";
import { theme } from "../../lib/theme";

type DemoAccount = "client" | "partner" | "admin" | "skip";

const demoCredentials: Record<DemoAccount, { email: string; password: string }> = {
  client: { email: "client@imulab.com", password: "client123" },
  partner: { email: "partner@imulab.com", password: "partner123" },
  admin: { email: "admin@imulab.com", password: "admin123" },
  /** Pre-seeded profile: female, 35, 28-day cycle day 7 — skips onboarding. */
  skip: { email: "skip@imulab.com", password: "skip123" },
};

/**
 * Direct video URL for the login hero (MP4, or HLS `.m3u8`).
 * Leave empty to use a still image (see bundled asset / env below).
 */
const HERO_VIDEO_URI = "";

/** Optional: override still with any direct image URL (set `EXPO_PUBLIC_LOGIN_HERO_IMAGE_URL` in `.env`). */
const HERO_STILL_URI = (process.env.EXPO_PUBLIC_LOGIN_HERO_IMAGE_URL ?? "").trim();

/**
 * Default login still: runner / motion, cool grey tones; soft blur applied in-app (see `blurRadius`).
 * Unsplash: Clem Onojeghuo — “person running on concrete road” (Brighton).
 */
const HERO_DEFAULT_STILL_URI =
  "https://images.unsplash.com/photo-1475274110913-480c45d0e873?auto=format&fit=crop&w=1600&h=2200&q=82";

/** Blur on the hero still (expo-image). Keep motion readable; too high reads as abstract mush. */
const HERO_STILL_BLUR_RADIUS = 10;

/** Monochrome login experiment: does not change global `theme`. */
const mono = {
  black: "#030303",
  surface: "rgba(10, 10, 10, 0.72)",
  wire: "rgba(255, 255, 255, 0.22)",
  wireSoft: "rgba(255, 255, 255, 0.12)",
  text: "#fafafa",
  textMid: "rgba(250, 250, 250, 0.58)",
  textDim: "rgba(250, 250, 250, 0.38)",
  fieldBg: "rgba(255, 255, 255, 0.04)",
  rim: "rgba(255, 255, 255, 0.09)",
  cta: "#f5f5f5",
  ctaLabel: "#0a0a0a",
};

function LoginHeroBackground() {
  const videoUri = HERO_VIDEO_URI.trim();
  if (videoUri) {
    return <LoginHeroVideo uri={videoUri} />;
  }

  const stillUri = HERO_STILL_URI || HERO_DEFAULT_STILL_URI;

  return (
    <Image
      source={{ uri: stillUri }}
      style={styles.heroImage}
      contentFit="cover"
      contentPosition="center"
      blurRadius={HERO_STILL_BLUR_RADIUS}
      transition={300}
    />
  );
}

function LoginHeroVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.showNowPlayingNotification = false;
    p.play();
  });

  return (
    <VideoView
      style={styles.heroImage}
      player={player}
      nativeControls={false}
      contentFit="cover"
      playsInline
      fullscreenOptions={{ enable: false }}
      pointerEvents="none"
    />
  );
}

export default function LoginScreen() {
  const { signIn, hasStoredSession, unlockStoredSession } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  const uiOpacity = useRef(new Animated.Value(0)).current;
  const uiTranslateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(uiOpacity, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(uiTranslateY, {
        toValue: 0,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [uiOpacity, uiTranslateY]);

  function applyDemoAccount(account: DemoAccount) {
    const credentials = demoCredentials[account];
    setEmail(credentials.email);
    setPassword(credentials.password);
  }

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Missing details", "Enter your email and password to continue.");
      return;
    }

    setLoading(true);
    try {
      const result = await signIn(email.trim(), password.trim());
      if (result.ok) {
        router.replace("/");
        return;
      }

      if (result.reason === "invalid_credentials") {
        Alert.alert("Login failed", "Invalid email or password.");
        return;
      }

      Alert.alert(
        "Can't reach IMULAB",
        result.detail
          ? `Sign-in failed: ${result.detail}`
          : "Check that the IMULAB backend is running, then try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickUnlock() {
    setUnlocking(true);
    const success = await unlockStoredSession();
    setUnlocking(false);

    if (success) {
      router.replace("/");
      return;
    }

    Alert.alert(
      "Unlock unavailable",
      "Face ID/passcode unlock failed. Sign in with email and password."
    );
  }

  const controlsDisabled = loading || unlocking;

  return (
    <View style={styles.root}>
      <LoginHeroBackground />
      <View style={styles.heroDim} />
      <View style={styles.heroRim} pointerEvents="none" />

      <Animated.View
        style={[
          styles.layer,
          {
            opacity: uiOpacity,
            transform: [{ translateY: uiTranslateY }],
          },
        ]}
      >
        <View style={styles.vertRail} pointerEvents="none">
          <Text style={styles.vertCaption}>BLOOD · TRAINING · RECOVERY</Text>
        </View>
        <KeyboardAvoidingView
          style={[styles.flex, styles.kbWrap]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.brandRow}>
              <View style={styles.brandPill}>
                <Text style={styles.brandWord}>IMULAB</Text>
              </View>
            </View>
            <Text
              style={[
                styles.headline,
                hasStoredSession ? styles.headlineAfterUnlockLine : styles.headlineSolo,
              ]}
            >
              Precision in every marker
            </Text>
            {hasStoredSession ? (
              <Text style={styles.lede}>
                Unlock with Face ID or passcode, or use email below.
              </Text>
            ) : null}

            <View style={styles.card}>
              {hasStoredSession ? (
                <TouchableOpacity
                  style={[styles.ghostBtn, controlsDisabled && styles.buttonDisabled]}
                  onPress={handleQuickUnlock}
                  disabled={controlsDisabled}
                  activeOpacity={0.88}
                >
                  <Text style={styles.ghostBtnText}>
                    {unlocking ? "Unlocking..." : "Unlock this device"}
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={mono.textDim}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                editable={!controlsDisabled}
              />

              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={mono.textDim}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                editable={!controlsDisabled}
              />

              <TouchableOpacity
                style={[styles.cta, controlsDisabled && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={controlsDisabled}
                activeOpacity={0.9}
              >
                <Text style={styles.ctaText}>{loading ? "Signing in..." : "Enter"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.signUpHit}
                onPress={() => router.push("/(auth)/signup")}
                activeOpacity={0.85}
                disabled={controlsDisabled}
              >
                <Text style={styles.signUpText}>New here · Create access</Text>
              </TouchableOpacity>

              {__DEV__ ? (
                <View style={styles.devWrap}>
                  <Text style={styles.devLabel}>Demo</Text>
                  <View style={styles.devRow}>
                    <TouchableOpacity
                      onPress={() => applyDemoAccount("client")}
                      style={styles.devPill}
                      activeOpacity={0.85}
                      disabled={controlsDisabled}
                    >
                      <Text style={styles.devPillText}>Client</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => applyDemoAccount("partner")}
                      style={styles.devPill}
                      activeOpacity={0.85}
                      disabled={controlsDisabled}
                    >
                      <Text style={styles.devPillText}>Partner</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => applyDemoAccount("admin")}
                      style={styles.devPill}
                      activeOpacity={0.85}
                      disabled={controlsDisabled}
                    >
                      <Text style={styles.devPillText}>Admin</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => applyDemoAccount("skip")}
                      style={styles.devPill}
                      activeOpacity={0.85}
                      disabled={controlsDisabled}
                    >
                      <Text style={styles.devPillText}>Client skip</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: mono.black,
  },
  flex: {
    flex: 1,
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
  },
  heroDim: {
    ...StyleSheet.absoluteFillObject,
    /* Unify colour still + blur toward a monochrome shell. */
    backgroundColor: "rgba(0, 0, 0, 0.36)",
  },
  heroRim: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "44%",
    backgroundColor: mono.rim,
  },
  vertRail: {
    position: "absolute",
    left: 0,
    top: 140,
    bottom: 140,
    width: 28,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 0,
  },
  vertCaption: {
    color: mono.textDim,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 3.2,
    transform: [{ rotate: "-90deg" }],
    width: 220,
    textAlign: "center",
    fontFamily: theme.fonts.body,
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
  },
  kbWrap: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.xxl * 1.75,
    paddingBottom: theme.spacing.xxl * 1.5,
  },
  brandRow: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.md,
  },
  brandPill: {
    borderWidth: 1.5,
    borderColor: mono.text,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  brandWord: {
    color: mono.text,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 4,
    fontFamily: theme.fonts.body,
  },
  headline: {
    color: mono.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600",
    textAlign: "center",
    letterSpacing: -0.3,
    fontFamily: theme.fonts.body,
  },
  headlineSolo: {
    marginBottom: theme.spacing.xl,
  },
  headlineAfterUnlockLine: {
    marginBottom: theme.spacing.sm,
  },
  lede: {
    color: mono.textMid,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: theme.spacing.xl,
    paddingHorizontal: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  card: {
    alignSelf: "center",
    width: "100%",
    maxWidth: Math.min(420, theme.layout.maxReadableWidth),
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: mono.wireSoft,
    backgroundColor: mono.surface,
    padding: theme.layout.cardPadding,
  },
  input: {
    backgroundColor: mono.fieldBg,
    color: mono.text,
    minHeight: theme.layout.minTouchTarget,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: mono.wireSoft,
    fontSize: theme.fontSize.md,
    fontFamily: theme.fonts.body,
  },
  ghostBtn: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: mono.wire,
    minHeight: theme.layout.minTouchTarget,
    paddingVertical: theme.spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.md,
    backgroundColor: "transparent",
  },
  ghostBtnText: {
    color: mono.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    letterSpacing: 0.4,
    fontFamily: theme.fonts.body,
  },
  cta: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: mono.cta,
    minHeight: theme.layout.minTouchTarget,
    paddingVertical: theme.spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: theme.spacing.sm,
  },
  ctaText: {
    color: mono.ctaLabel,
    fontSize: theme.fontSize.md,
    fontWeight: "900",
    letterSpacing: 0.8,
    fontFamily: theme.fonts.body,
  },
  signUpHit: {
    marginTop: theme.spacing.lg,
    alignItems: "center",
    paddingVertical: 8,
  },
  signUpText: {
    color: mono.textMid,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: 0.5,
    fontFamily: theme.fonts.body,
  },
  devWrap: {
    marginTop: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: mono.wireSoft,
    paddingTop: theme.spacing.md,
  },
  devLabel: {
    color: mono.textDim,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  devRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    flexWrap: "wrap",
  },
  devPill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: mono.wire,
    backgroundColor: "transparent",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
  },
  devPillText: {
    color: mono.text,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
