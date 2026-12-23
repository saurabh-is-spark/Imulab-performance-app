import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Linking, Platform } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { KnitRow } from "../../../features/knit/KnitParts";
import { KnitShell } from "../../../features/knit/KnitShell";
import { notAvailable } from "../../../features/knit/routes";
import { knit, neutral } from "../../../features/knit/tokens";
import { SUPPORT_EMAIL, supportMailto } from "../../../lib/support";

const showGarminDebug = __DEV__ || process.env.EXPO_PUBLIC_IMULAB_BACKEND === "hybrid";

export default function SettingsScreen() {
  const router = useRouter();
  const { hasStoredSession } = useAuth();
  const later = (title: string) => () => router.push(notAvailable(title, "settings") as never);
  const lock = Platform.OS === "web" ? { sub: "Only on the phone app", status: "Off" }
    : hasStoredSession ? { sub: "Opens with Face ID or your passcode", status: "On" }
    : { sub: "Asks for your password each time you leave the app", status: "On" };

  return (
    <KnitShell fabric={neutral("Settings")} title="Settings." back={{ label: "You", href: "/you" }} search={false}>
      <KnitRow title="App lock" sub={lock.sub} status={lock.status} statusColor={lock.status === "On" ? knit.olive : knit.muted} />
      <KnitRow title="Change password" sub="Not available yet" onPress={later("Change password")} />
      <KnitRow title="Notifications" sub="Not available yet" onPress={later("Notifications")} />
      <KnitRow title="Privacy policy" sub="How your data is used" onPress={() => router.push("/privacy-policy" as never)} />
      <KnitRow title="Download your data" sub="Not available yet" onPress={later("Download your data")} />
      <KnitRow title="Delete your account" sub="Not available yet" onPress={later("Delete your account")} />
      {showGarminDebug ? <KnitRow title="Garmin debug" sub="Development only" onPress={() => router.push("/garmin-debug" as never)} /> : null}
      <KnitRow title="Contact support" sub={SUPPORT_EMAIL} onPress={() => { Linking.openURL(supportMailto("IMULAB app")).catch(() => {}); }} />
      <KnitRow title="App version" sub={Constants.expoConfig?.version ?? "Unknown"} last />
    </KnitShell>
  );
}
