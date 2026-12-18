import { Redirect, Slot } from "expo-router";
import { useAuth } from "../../auth/AuthContext";
import { AppLaunchScreen } from "../../components/AppLaunchScreen";

export default function ProtectedLayout() {
  const { token, user, isBootstrapping } = useAuth();

  // Wait while auth is loading
  if (isBootstrapping) {
    return <AppLaunchScreen subtitle="Validating secure access..." />;
  }

  // Session must contain both token and profile.
  if (!token || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Slot />;
}
