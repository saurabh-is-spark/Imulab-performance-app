import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import { KnitButton, KnitChoices, KnitError, KnitField, KnitLink, KnitMessage } from "../../features/knit/KnitParts";
import { KnitShell } from "../../features/knit/KnitShell";
import { entryFabric } from "../../features/knit/tokens";
import { PASSWORD_MIN, signupErrors, type SignupErrors, type SignupForm } from "../../lib/signupRules";
import { getUserByEmail } from "../../services/api";
import { apiOrigin, backendRuntimeMode } from "../../services/backend";
import { clearClientOnboardingProfile } from "../../services/clientOnboarding";

/** No account is created yet: our login service is ACTION_PLAN Phase 4. The demo opens a synthetic member instead. */
const isDemo = backendRuntimeMode === "demo" && apiOrigin === null;
const demoMember = { email: "client@imulab.com", password: "client123" };

const paths = [
  { value: "new", label: "I'm new to IMULAB" },
  { value: "tested", label: "I've tested before" },
];

export default function SignupScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [path, setPath] = useState("new");
  const [form, setForm] = useState<SignupForm>({ inviteCode: "", name: "", email: "", password: "" });
  const [errors, setErrors] = useState<SignupErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const field = (key: keyof SignupForm) => ({
    value: form[key],
    error: errors[key],
    editable: !loading,
    onChangeText: (text: string) => {
      setForm(current => ({ ...current, [key]: text }));
      setErrors(current => ({ ...current, [key]: undefined }));
    },
  });

  async function submit() {
    const found = signupErrors(form);
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length > 0) return;
    if (!isDemo) {
      setProblem("New accounts cannot be created in the app yet. Nothing has been sent.");
      return;
    }
    setLoading(true);
    try {
      // Start the demo member from an empty profile, so setup runs from the first question.
      const member = await getUserByEmail(demoMember.email);
      if (member) await clearClientOnboardingProfile(member.id);
      const result = await signIn(demoMember.email, demoMember.password);
      if (result.ok) router.replace("/");
      else setProblem("The demo account could not be opened. Try again.");
    } catch {
      setProblem("The demo account could not be opened. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KnitShell
      fabric={entryFabric}
      section="Welcome"
      title="Create your account."
      subtitle="IMULAB is open to invited members."
      back={{ label: "Sign in", href: "/login" }}
      search={false}
      tabs={false}
      footer={path === "new" ? <KnitButton label={loading ? "Creating your account" : "Create account"} onPress={() => void submit()} disabled={loading} /> : undefined}
    >
      <KnitChoices compact choices={paths} selected={[path]} onPress={setPath} />
      <View style={styles.form}>
        {path === "new" ? (
          <>
            <KnitField label="Invitation code" {...field("inviteCode")} autoCapitalize="characters" autoCorrect={false} />
            <KnitField label="Name" {...field("name")} autoComplete="name" textContentType="name" />
            <KnitField label="Email" {...field("email")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" />
            <KnitField label={`Password, at least ${PASSWORD_MIN} characters`} {...field("password")} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
            {problem ? <KnitError>{problem}</KnitError> : null}
            {isDemo ? <KnitMessage title="Demo" detail="This opens a made-up member. The details you type here are not saved or sent." /> : null}
          </>
        ) : (
          <KnitMessage title="Not available yet" detail="Linking earlier results to a new account needs a secure identity check, which is still to be built. Your results have not been searched." />
        )}
        <KnitLink label="Already have an account? Sign in" onPress={() => router.navigate("/login")} />
      </View>
    </KnitShell>
  );
}

const styles = StyleSheet.create({ form: { marginTop: 18 } });
