import { StyleSheet, Text, View } from "react-native";
import type { CoachProgrammeSection } from "../lib/types";
import { theme } from "../lib/theme";

type Props = {
  section: CoachProgrammeSection;
  /** e.g. "Training" | "Nutrition" */
  defaultTitle: string;
};

/**
 * Editorial, text-first block for coach-authored programme copy on the client app.
 */
export function ProgrammeSectionCard({ section, defaultTitle }: Props) {
  const title = section.title?.trim() || defaultTitle;
  const phase = section.phaseLabel?.trim();
  const dateRange =
    section.effectiveFrom && section.effectiveTo
      ? `${section.effectiveFrom} → ${section.effectiveTo}`
      : section.effectiveFrom
        ? `From ${section.effectiveFrom}`
        : undefined;

  return (
    <View style={styles.wrap}>
      {(phase || dateRange) && (
        <Text style={styles.kicker}>
          {[phase, dateRange].filter(Boolean).join(" · ")}
        </Text>
      )}
      <Text style={styles.title}>{title}</Text>
      <View style={styles.rule} />
      <Text style={styles.body}>{section.bodyMarkdown.trim()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.editorial.ruleColor,
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  kicker: {
    fontSize: theme.editorial.kickerSize,
    fontWeight: theme.fontWeight.semibold,
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    color: theme.editorial.kickerColor,
    marginBottom: theme.spacing.xs,
  },
  title: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    letterSpacing: theme.letterSpacing.tight,
    lineHeight: theme.lineHeight.lg,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.editorial.ruleColor,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    maxWidth: 48,
  },
  body: {
    fontSize: theme.fontSize.sm,
    lineHeight: theme.editorial.bodyLineHeight,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.normal,
  },
});
