import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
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
import { useAuth } from "../../auth/AuthContext";
import { theme } from "../../lib/theme";
import { getUserByEmail } from "../../services/api";
import {
  clearClientOnboardingProfile,
  setClientOnboardingPreviewFlag,
} from "../../services/clientOnboarding";

type DemoAccount = "client" | "partner" | "admin";
type DemoSignupRole = DemoAccount | "temp";
type SignupMode = "demo" | "real";
type RealSignupPath = "historical" | "new";

const demoCredentials: Record<DemoAccount, { email: string; password: string }> = {
  client: { email: "client@imulab.com", password: "client123" },
  partner: { email: "partner@imulab.com", password: "partner123" },
  admin: { email: "admin@imulab.com", password: "admin123" },
};

const roleToAccount: Record<DemoSignupRole, DemoAccount> = {
  client: "client",
  partner: "partner",
  admin: "admin",
  temp: "client",
};

const HERO_IMAGE =
  "https://cdn.prod.website-files.com/6718f184e297b881f59fb7ad/6729143270ad56f3f5fa6adb_man.webp";

function createDemoSeed(role: DemoSignupRole): { email: string; password: string } {
  const base = Date.now().toString().slice(-6);
  const nonce = Math.floor(Math.random() * 9000 + 1000);
  return {
    email: `${role}.${base}${nonce}@demo.imulab.local`,
    password: `imulab-${role}-${nonce}`,
  };
}

export default function SignupScreen() {
  const router = useRouter();
  const { signIn } = useAuth();

  const [mode, setMode] = useState<SignupMode>("demo");
  const [demoRole, setDemoRole] = useState<DemoSignupRole>("client");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [realPath, setRealPath] = useState<RealSignupPath>("historical");
  const [claimEmail, setClaimEmail] = useState("");
  const [claimDob, setClaimDob] = useState("");
  const [claimReference, setClaimReference] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (mode !== "demo") return;
    const seed = createDemoSeed(demoRole);
    setDemoEmail(seed.email);
    setDemoPassword(seed.password);
  }, [mode, demoRole]);

  async function handleDemoSignup() {
    const account = roleToAccount[demoRole];
    const credentials = demoCredentials[account];
    setLoading(true);

    try {
      const result = await signIn(credentials.email, credentials.password);
      if (!result.ok) {
        Alert.alert(
          "Sign up unavailable",
          result.reason === "invalid_credentials"
            ? "Demo account could not be opened. Try again or use Login."
            : "Unable to reach IMULAB. Check your connection and try again."
        );
        return;
      }

      if (account === "client") {
        try {
          const user = await getUserByEmail(credentials.email);
          if (user?.role === "client") {
            if (demoRole === "temp") {
              await clearClientOnboardingProfile(user.id);
              await setClientOnboardingPreviewFlag(user.id, true);
            } else {
              await setClientOnboardingPreviewFlag(user.id, false);
            }
          }
        } catch {
          // best-effort for demo state reset
        }
      }

      router.replace("/");
    } finally {
      setLoading(false);
    }
  }

  async function handleStartHistoricalClaim() {
    if (!claimEmail.trim() || !claimDob.trim() || !claimReference.trim()) {
      Alert.alert(
        "Missing details",
        "Enter email, date of birth, and test/order reference to continue."
      );
      return;
    }

    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 900));
    setLoading(false);

    Alert.alert(
      "Check your inbox",
      "If details match an existing record, we will send a secure verification link."
    );
  }

  async function handleCreateNewAccount() {
    if (!newEmail.trim() || !newPassword.trim()) {
      Alert.alert("Missing details", "Enter email and password to continue.");
      return;
    }
    if (newPassword.trim().length < 8) {
      Alert.alert("Password too short", "Use at least 8 characters.");
      return;
    }

    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 900));
    setLoading(false);

    Alert.alert(
      "Sign up started",
      "This path is ready in UI. Next step is connecting it to production account APIs."
    );
  }

  function roleButton(role: DemoSignupRole) {
    const active = role === demoRole;
    return (
      <TouchableOpacity
        key={role}
        style={[styles.rolePill, active && styles.rolePillActive]}
        onPress={() => setDemoRole(role)}
        activeOpacity={0.86}
        disabled={loading}
      >
        <Text style={[styles.rolePillText, active && styles.rolePillTextActive]}>
          {role.charAt(0).toUpperCase() + role.slice(1)}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.root}>
      <Image source={{ uri: HERO_IMAGE }} style={styles.heroImage} contentFit="cover" />
      <View style={styles.heroShade} />
      <View style={styles.heroGlowTop} />
      <View style={styles.heroGlowBottom} />

      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.root}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace("/(auth)/login")}
            activeOpacity={0.86}
          >
            <Text style={styles.backText}>Back to Sign In</Text>
          </TouchableOpacity>

          <View style={styles.heroCopy}>
            <Text style={styles.title}>Create your IMULAB access</Text>
            <Text style={styles.subtitle}>
              Demo mode is for walkthroughs. Real mode previews secure account paths.
            </Text>
          </View>

          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeButton, mode === "demo" && styles.modeButtonActive]}
              onPress={() => setMode("demo")}
              activeOpacity={0.86}
              disabled={loading}
            >
              <Text style={[styles.modeText, mode === "demo" && styles.modeTextActive]}>
                Demo
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === "real" && styles.modeButtonActive]}
              onPress={() => setMode("real")}
              activeOpacity={0.86}
              disabled={loading}
            >
              <Text style={[styles.modeText, mode === "real" && styles.modeTextActive]}>
                Real
              </Text>
            </TouchableOpacity>
          </View>

          {mode === "demo" ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Demo sign up</Text>
              <Text style={styles.cardSubtitle}>
                Autopopulated each time for quick testing. Temp is UI-only.
              </Text>

              <View style={styles.roleWrap}>
                {(["client", "partner", "admin", "temp"] as DemoSignupRole[]).map(roleButton)}
              </View>

              <View style={styles.previewBox}>
                <Text style={styles.previewLabel}>Preview email</Text>
                <Text style={styles.previewValue}>{demoEmail}</Text>
                <Text style={styles.previewLabel}>Preview password</Text>
                <Text style={styles.previewValue}>{demoPassword}</Text>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={() => void handleDemoSignup()}
                activeOpacity={0.86}
                disabled={loading}
              >
                <Text style={styles.primaryButtonText}>
                  {loading ? "Creating..." : "Create Demo Sign Up"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Real sign up preview</Text>
              <Text style={styles.cardSubtitle}>
                Choose a secure path depending on whether the client has tested before.
              </Text>

              <View style={styles.pathWrap}>
                <TouchableOpacity
                  style={[styles.pathCard, realPath === "historical" && styles.pathCardActive]}
                  onPress={() => setRealPath("historical")}
                  activeOpacity={0.86}
                  disabled={loading}
                >
                  <Text
                    style={[styles.pathTitle, realPath === "historical" && styles.pathTitleActive]}
                  >
                    I&apos;ve tested before
                  </Text>
                  <Text style={styles.pathSubtitle}>Securely claim existing records</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pathCard, realPath === "new" && styles.pathCardActive]}
                  onPress={() => setRealPath("new")}
                  activeOpacity={0.86}
                  disabled={loading}
                >
                  <Text style={[styles.pathTitle, realPath === "new" && styles.pathTitleActive]}>
                    I&apos;m new to IMULAB
                  </Text>
                  <Text style={styles.pathSubtitle}>Create a fresh account</Text>
                </TouchableOpacity>
              </View>

              {realPath === "historical" ? (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Email used on previous test"
                    placeholderTextColor={theme.colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={claimEmail}
                    onChangeText={setClaimEmail}
                    editable={!loading}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Date of birth (DD/MM/YYYY)"
                    placeholderTextColor={theme.colors.textMuted}
                    value={claimDob}
                    onChangeText={setClaimDob}
                    editable={!loading}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Test/order reference"
                    placeholderTextColor={theme.colors.textMuted}
                    value={claimReference}
                    onChangeText={setClaimReference}
                    editable={!loading}
                  />
                  <Text style={styles.securityNote}>
                    Responses are intentionally neutral to protect personal health data.
                  </Text>
                  <TouchableOpacity
                    style={[styles.primaryButton, loading && styles.buttonDisabled]}
                    onPress={() => void handleStartHistoricalClaim()}
                    activeOpacity={0.86}
                    disabled={loading}
                  >
                    <Text style={styles.primaryButtonText}>
                      {loading ? "Checking..." : "Start Secure Verification"}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Email"
                    placeholderTextColor={theme.colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={newEmail}
                    onChangeText={setNewEmail}
                    editable={!loading}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Password (min 8 characters)"
                    placeholderTextColor={theme.colors.textMuted}
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                    editable={!loading}
                  />
                  <TouchableOpacity
                    style={[styles.primaryButton, loading && styles.buttonDisabled]}
                    onPress={() => void handleCreateNewAccount()}
                    activeOpacity={0.86}
                    disabled={loading}
                  >
                    <Text style={styles.primaryButtonText}>
                      {loading ? "Creating..." : "Create Account"}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
  },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.heroScrim,
  },
  heroGlowTop: {
    position: "absolute",
    width: 330,
    height: 330,
    borderRadius: 165,
    backgroundColor: theme.colors.heroGlowWarm,
    top: -130,
    right: -70,
  },
  heroGlowBottom: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "rgba(197, 166, 117, 0.16)",
    bottom: -120,
    left: -90,
  },
  content: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.xxl * 1.25,
    paddingBottom: theme.spacing.xxl * 2,
  },
  backButton: {
    alignSelf: "flex-start",
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  backText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  heroCopy: {
    marginBottom: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "900",
    fontFamily: theme.fonts.body,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.sm,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
  },
  modeRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  modeButton: {
    flex: 1,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.heroSegmentBorder,
    backgroundColor: theme.colors.heroSegmentFill,
    paddingVertical: theme.spacing.sm + 1,
    alignItems: "center",
  },
  modeButtonActive: {
    backgroundColor: theme.colors.heroSegmentActiveFill,
    borderColor: theme.colors.heroSegmentActiveBorder,
  },
  modeText: {
    color: theme.colors.textSecondary,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  modeTextActive: {
    color: theme.colors.text,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.lg,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  cardSubtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
    fontFamily: theme.fonts.body,
  },
  roleWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  rolePill: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
  },
  rolePillActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  rolePillText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  rolePillTextActive: {
    color: theme.colors.text,
  },
  previewBox: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.md,
    gap: 4,
    marginBottom: theme.spacing.md,
  },
  previewLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  previewValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.xs,
    fontFamily: theme.fonts.mono,
  },
  pathWrap: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  pathCard: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
    paddingVertical: theme.spacing.sm + 2,
    paddingHorizontal: theme.spacing.md,
  },
  pathCardActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  pathTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
  pathTitleActive: {
    color: theme.colors.text,
  },
  pathSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
    fontFamily: theme.fonts.body,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    borderRadius: theme.borderRadius.md,
    color: theme.colors.text,
    paddingVertical: theme.spacing.sm + 2,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    fontSize: theme.fontSize.sm,
    fontFamily: theme.fonts.body,
  },
  securityNote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
    fontFamily: theme.fonts.body,
    marginBottom: theme.spacing.sm,
  },
  primaryButton: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.sm + 2,
    alignItems: "center",
    marginTop: theme.spacing.xs,
  },
  primaryButtonText: {
    color: theme.colors.background,
    fontWeight: "900",
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSize.sm,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
});
