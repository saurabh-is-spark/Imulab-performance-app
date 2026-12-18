import { HeaderBackButton } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import type {
  NativeStackHeaderBackProps,
  NativeStackNavigationOptions,
} from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View } from "react-native";
import { theme } from "./theme";

/** Frosted stack header, matches tab dock / partner editorial chrome */
function EditorialStackHeaderBackground() {
  if (Platform.OS === "web") {
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "rgba(12, 12, 12, 0.94)",
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.colors.editorialGlassBorderSoft,
          },
        ]}
      />
    );
  }
  const { ios, android } = theme.editorial.headerBlurIntensity;
  const intensity = Platform.OS === "ios" ? ios : android;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "rgba(255, 255, 255, 0.035)",
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.colors.editorialGlassBorderSoft,
          },
        ]}
      />
    </View>
  );
}

/**
 * Native-stack headers: back control reads like programme kickers (caps, tracked).
 * Pair with explicit `headerBackTitle` on nested screens where the default title is long.
 */
export const editorialHeaderBackTitleStyle = {
  fontSize: theme.editorial.kickerSize,
  fontWeight: "600" as const,
  letterSpacing: theme.letterSpacing.eyebrow,
  textTransform: "uppercase" as const,
  color: theme.editorial.kickerColor,
};

function EditorialStackBack(props: NativeStackHeaderBackProps) {
  const navigation = useNavigation();
  if (!props.canGoBack) return null;
  /**
   * Native stack only passes tintColor, canGoBack, label, href to custom `headerLeft`, not `onPress`.
   * Without an explicit handler the chevron/"Console" label renders but does nothing.
   */
  return (
    <HeaderBackButton
      displayMode="default"
      label={props.label}
      labelStyle={editorialHeaderBackTitleStyle}
      tintColor={props.tintColor ?? theme.colors.text}
      href={props.href}
      onPress={() => navigation.goBack()}
    />
  );
}

export const editorialStackScreenOptions: NativeStackNavigationOptions = {
  headerTransparent: true,
  headerBackground: () => <EditorialStackHeaderBackground />,
  headerStyle: {
    backgroundColor: "transparent",
  },
  headerTintColor: theme.colors.text,
  headerShadowVisible: false,
  headerTitleStyle: {
    fontWeight: "600",
    fontSize: 17,
    letterSpacing: theme.letterSpacing.label,
    color: theme.colors.text,
  } as NativeStackNavigationOptions["headerTitleStyle"],
  headerBackButtonDisplayMode: "default",
  headerBackTitleStyle: editorialHeaderBackTitleStyle,
  contentStyle: { backgroundColor: theme.colors.background },
  headerLeft: (p) => <EditorialStackBack {...p} />,
};
