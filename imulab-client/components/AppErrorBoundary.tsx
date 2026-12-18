import * as Linking from "expo-linking";
import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { supportMailto, SUPPORT_EMAIL } from "../lib/support";
import { theme } from "../lib/theme";

type Props = { children: ReactNode };
type State = { hasError: boolean };

/**
 * Catches React render errors so testers see a recovery screen instead of a blank shell.
 * Logs to console for Metro / device logs.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[IMULAB AppErrorBoundary]", error.message, info.componentStack);
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
      Sentry.captureException(error, { extra: { componentStack: info.componentStack } });
    } catch {
      /* Sentry optional */
    }
  }

  handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View style={styles.wrap}>
          <View style={styles.card}>
            <Text style={styles.title}>Something didn&apos;t load</Text>
            <Text style={styles.body}>
              This can happen in early builds. Try again, if it keeps happening, force-close the app and reopen, or
              email {SUPPORT_EMAIL} with what you tapped last.
            </Text>
            <TouchableOpacity
              onPress={this.handleRetry}
              style={styles.btn}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Try again"
            >
              <Text style={styles.btnText}>Try again</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                void Linking.openURL(
                  supportMailto("IMULAB app issue", "What I did before the error:\n\n")
                )
              }
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Email ${SUPPORT_EMAIL}`}
            >
              <Text style={styles.secondaryBtnText}>Email support</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: "center",
    paddingHorizontal: theme.layout.screenPadding,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.layout.cardPadding,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.borderSubtle,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    marginBottom: theme.spacing.sm,
    fontFamily: theme.fonts.body,
  },
  body: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: theme.lineHeight.sm,
    marginBottom: theme.spacing.lg,
    fontFamily: theme.fonts.body,
  },
  btn: {
    alignSelf: "flex-start",
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.borderRadius.full,
    minHeight: theme.layout.minTouchTarget,
    justifyContent: "center",
  },
  btnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    fontFamily: theme.fonts.body,
  },
  secondaryBtn: {
    alignSelf: "flex-start",
    marginTop: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    minHeight: 44,
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
});
