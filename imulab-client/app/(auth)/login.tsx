import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import { KnitButton, KnitChoices, KnitError, KnitField, KnitLink, KnitTag } from "../../features/knit/KnitParts";
import { KnitShell } from "../../features/knit/KnitShell";
import { entryFabric } from "../../features/knit/tokens";

/** Synthetic accounts, offered in development builds only. "skip" has a finished profile. */
const demoAccounts = [
  { value: "client", label: "Client", email: "client@imulab.com", password: "client123" },
  { value: "partner", label: "Partner", email: "partner@imulab.com", password: "partner123" },
  { value: "admin", label: "Admin", email: "admin@imulab.com", password: "admin123" },
  { value: "skip", label: "Client skip", email: "skip@imulab.com", password: "skip123" },
];

export default function LoginScreen() {
  const { hasStoredSession } = useAuth();
  const [useEmail, setUseEmail] = useState(false);
  return hasStoredSession && !useEmail ? <Unlock onUseEmail={() => setUseEmail(true)} /> : <SignIn />;
}

/** The app locks when it leaves the screen. The saved session opens with Face ID or the device passcode. */
function Unlock({ onUseEmail }: { onUseEmail: () => void }) {
  const router = useRouter();
  const { unlockStoredSession } = useAuth();
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlock() {
    setError(null);
    setUnlocking(true);
    const opened = await unlockStoredSession();
    setUnlocking(false);
    if (opened) router.replace("/");
    else setError("IMULAB could not be unlocked. Try again, or sign in with your email.");
  }

  return (
    <KnitShell
      fabric={entryFabric}
      section="Locked"
      title="Welcome back."
      subtitle="Use Face ID or your device passcode to open IMULAB."
      search={false}
      tabs={false}
      footer={
        <>
          <KnitButton label={unlocking ? "Unlocking" : "Unlock"} onPress={() => void unlock()} disabled={unlocking} />
          <KnitLink label="Use email and password" onPress={onUseEmail} />
        </>
      }
    >
      {error ? <KnitError>{error}</KnitError> : null}
    </KnitShell>
  );
}

function SignIn() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (loading) return;
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setError(null);
    setLoading(true);
    const result = await signIn(email.trim(), password);
    setLoading(false);
    if (result.ok) router.replace("/");
    else setError(result.reason === "invalid_credentials" ? "That email or password is not right." : "We could not reach IMULAB. Check your connection and try again.");
  }

  return (
    <KnitShell
      fabric={entryFabric}
      title={"Sign in to\nIMULAB."}
      subtitle="Your biology, training and recovery in one place."
      search={false}
      tabs={false}
      footer={
        <>
          <KnitButton label={loading ? "Signing in" : "Sign in"} onPress={() => void submit()} disabled={loading} />
          <KnitLink label="New here? Create your account" onPress={() => router.push("/signup")} />
        </>
      }
    >
      <KnitField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" editable={!loading} />
      <KnitField label="Password" value={password} onChangeText={setPassword} secure autoCapitalize="none" autoComplete="current-password" textContentType="password" editable={!loading} returnKeyType="go" onSubmitEditing={() => void submit()} />
      {error ? <KnitError>{error}</KnitError> : null}
      <KnitLink label="Forgot your password?" onPress={() => router.push("/forgot-password" as never)} />
      {__DEV__ ? (
        <View style={styles.demo}>
          <KnitTag>Demo accounts</KnitTag>
          <KnitChoices
            compact
            choices={demoAccounts}
            selected={demoAccounts.filter(account => account.email === email).map(account => account.value)}
            onPress={value => {
              const account = demoAccounts.find(item => item.value === value);
              if (!account) return;
              setEmail(account.email);
              setPassword(account.password);
            }}
          />
        </View>
      ) : null}
    </KnitShell>
  );
}

const styles = StyleSheet.create({ demo: { marginTop: 14, gap: 12 } });
