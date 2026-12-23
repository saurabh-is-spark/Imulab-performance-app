import { Slot } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { useEffect } from "react";
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from "@expo-google-fonts/dm-sans";
import { DMMono_400Regular, DMMono_500Medium } from "@expo-google-fonts/dm-mono";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../auth/AuthContext";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { initSentry, wrapWithSentry } from "../lib/sentry";

function RootLayout() {
  // Load fonts, but do not block rendering if they are not ready yet.
  useFonts({
    "DM Sans": DMSans_400Regular,
    "DM Sans Medium": DMSans_500Medium,
    "DM Sans Bold": DMSans_700Bold,
    "DM Mono": DMMono_400Regular,
    "DM Mono Medium": DMMono_500Medium,
    Manrope: require("../assets/knit/fonts/Manrope-Regular.ttf"),
    "Manrope Medium": require("../assets/knit/fonts/Manrope-Medium.ttf"),
  });

  useEffect(() => {
    initSentry();
  }, []);

  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AuthProvider>
          <StatusBar style="light" />
          <Slot />
        </AuthProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

export default wrapWithSentry(RootLayout);
