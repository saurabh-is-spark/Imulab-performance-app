import { Redirect } from "expo-router";
import { useRef } from "react";
import { useAuth } from "../auth/AuthContext";
import { AppLaunchScreen } from "../components/AppLaunchScreen";
import { homeRouteForRole } from "../lib/roleRouting";

export default function Index() {
  const { user, isBootstrapping } = useAuth();
  const hasRedirected = useRef(false);

  if (!isBootstrapping) {
    hasRedirected.current = true;
  }

  if (isBootstrapping && !hasRedirected.current) {
    return <AppLaunchScreen showBranding={false} />;
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Redirect href={homeRouteForRole(user.role)} />;
}
