import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { theme } from "../lib/theme";

export type FlowStepState = "done" | "current" | "upcoming";

export interface FlowStep {
  id: string;
  label: string;
  state: FlowStepState;
}

interface FlowStepperProps {
  steps: FlowStep[];
}

export const FlowStepper = memo(function FlowStepper({ steps }: FlowStepperProps) {
  return (
    <View style={styles.wrap}>
      {steps.map((step, index) => {
        const isDone = step.state === "done";
        const isCurrent = step.state === "current";
        const nodeText = isDone ? "OK" : `${index + 1}`;

        return (
          <View key={step.id} style={styles.stepWrap}>
            <View
              style={[
                styles.node,
                isDone && styles.nodeDone,
                isCurrent && styles.nodeCurrent,
              ]}
            >
              <Text
                style={[
                  styles.nodeText,
                  (isDone || isCurrent) && styles.nodeTextStrong,
                ]}
              >
                {nodeText}
              </Text>
            </View>
            {index < steps.length - 1 ? (
              <View
                style={[
                  styles.connector,
                  steps[index + 1].state !== "upcoming" && styles.connectorDone,
                ]}
              />
            ) : null}
            <Text
              style={[
                styles.label,
                isCurrent && styles.labelCurrent,
                isDone && styles.labelDone,
              ]}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  stepWrap: {
    flex: 1,
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  node: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeDone: {
    backgroundColor: "rgba(34, 197, 94, 0.18)",
    borderColor: "rgba(34, 197, 94, 0.45)",
  },
  nodeCurrent: {
    backgroundColor: "rgba(197, 166, 117, 0.20)",
    borderColor: "rgba(197, 166, 117, 0.52)",
    shadowColor: theme.colors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  nodeText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  nodeTextStrong: {
    color: theme.colors.text,
  },
  connector: {
    position: "absolute",
    top: 16,
    right: "-50%",
    width: "100%",
    height: 1,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  connectorDone: {
    backgroundColor: "rgba(197, 166, 117, 0.55)",
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 16,
    minHeight: 30,
  },
  labelCurrent: {
    color: theme.colors.text,
  },
  labelDone: {
    color: theme.colors.primaryLight,
  },
});
