import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { knit } from "./tokens";

/** Small spaced capitals that name a section. */
export function KnitTag({ children, color = knit.gold }: { children: string; color?: string }) {
  return <Text style={[styles.tag, { color }]}>{children.toUpperCase()}</Text>;
}

type RowProps = { title: string; sub?: string; status?: string; statusColor?: string; last?: boolean; onPress?: () => void };

/** A line in a list: title, detail, an optional state on the right, and a hairline beneath. */
export function KnitRow({ title, sub, status, statusColor = knit.muted, last = false, onPress }: RowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={[title, sub, status].filter(Boolean).join(". ")}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {status ? <Text style={[styles.status, { color: statusColor }]}>{status}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={knit.muted} /> : null}
    </Pressable>
  );
}

export function KnitCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function KnitButton({ label, onPress, secondary = false, disabled = false }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, secondary && styles.secondary, pressed && styles.pressed, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

/** A quiet action in plain text. */
export function KnitLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.link, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

type FieldProps = Omit<TextInputProps, "style" | "secureTextEntry"> & { label: string; error?: string; secure?: boolean };

/** A labelled text box. A secure one can be shown while typing. */
export function KnitField({ label, error, secure = false, multiline, ...input }: FieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputBox, error ? styles.inputError : null]}>
        <TextInput
          {...input}
          multiline={multiline}
          style={[styles.input, multiline && styles.multiline]}
          secureTextEntry={secure && !visible}
          placeholderTextColor={knit.outline}
          accessibilityLabel={error ? `${label}. ${error}` : label}
        />
        {secure ? (
          <Pressable style={styles.reveal} onPress={() => setVisible(value => !value)} accessibilityRole="button" accessibilityLabel={visible ? "Hide password" : "Show password"}>
            <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={19} color={knit.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** A problem that belongs to the whole form. Read out as soon as it appears. */
export function KnitError({ children }: { children: string }) {
  return <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{children}</Text>;
}

type Choice = { value: string; label: string };
type ChoicesProps = { choices: Choice[]; selected: string[]; onPress: (value: string) => void; multiple?: boolean; compact?: boolean };

/** Full-width answers, or wrapped pills when compact. */
export function KnitChoices({ choices, selected, onPress, multiple = false, compact = false }: ChoicesProps) {
  return (
    <View style={compact ? styles.pills : styles.choices} accessibilityRole={multiple ? undefined : "radiogroup"}>
      {choices.map(choice => {
        const on = selected.includes(choice.value);
        return (
          <Pressable
            key={choice.value}
            style={({ pressed }) => [compact ? styles.pill : styles.choice, on && styles.chosen, pressed && styles.pressed]}
            onPress={() => onPress(choice.value)}
            accessibilityRole={multiple ? "checkbox" : "radio"}
            aria-checked={on}
          >
            <Text style={[styles.choiceText, compact && styles.pillText, on && styles.chosenText]}>{choice.label}</Text>
            {compact ? null : <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={20} color={on ? knit.gold : knit.outline} />}
          </Pressable>
        );
      })}
    </View>
  );
}

/** One plain message for empty, failed and waiting states, with an optional way forward. */
export function KnitMessage({ title, detail, action }: { title: string; detail?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <KnitCard>
      <Text style={styles.rowTitle} accessibilityRole="header">{title}</Text>
      {detail ? <Text style={[styles.rowSub, styles.detail]}>{detail}</Text> : null}
      {action ? <View style={styles.action}><KnitButton label={action.label} onPress={action.onPress} secondary /></View> : null}
    </KnitCard>
  );
}

const styles = StyleSheet.create({
  tag: { fontFamily: knit.fonts.regular, fontSize: 10, letterSpacing: 1.25 },
  row: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: knit.line },
  rowText: { flex: 1, gap: 6 },
  rowTitle: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 16 },
  rowSub: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 12.4, lineHeight: 18 },
  status: { fontFamily: knit.fonts.regular, fontSize: 12 },
  card: { backgroundColor: knit.card, borderRadius: 14, padding: 15 },
  detail: { marginTop: 8 },
  action: { marginTop: 14 },
  button: { minHeight: 51, borderRadius: 13, backgroundColor: knit.white, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  secondary: { backgroundColor: knit.ink, borderWidth: 1, borderColor: knit.outline },
  buttonText: { color: knit.ink, fontFamily: knit.fonts.medium, fontSize: 14.5 },
  secondaryText: { color: knit.white },
  disabled: { opacity: 0.5 },
  link: { minHeight: knit.touch, alignItems: "center", justifyContent: "center" },
  linkText: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 13 },
  field: { gap: 7, marginBottom: 14 },
  fieldLabel: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 12.4 },
  inputBox: { flexDirection: "row", alignItems: "center", borderRadius: 13, borderWidth: 1, borderColor: knit.line, backgroundColor: knit.card },
  inputError: { borderColor: knit.amber },
  input: { flex: 1, minHeight: 50, paddingHorizontal: 14, color: knit.white, fontFamily: knit.fonts.regular, fontSize: 16 },
  multiline: { minHeight: 90, paddingTop: 14, textAlignVertical: "top" },
  reveal: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  error: { color: knit.amber, fontFamily: knit.fonts.regular, fontSize: 12.4, lineHeight: 18 },
  choices: { gap: 8 },
  choice: { minHeight: 50, borderRadius: 13, borderWidth: 1, borderColor: knit.line, backgroundColor: knit.card, paddingHorizontal: 14, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  chosen: { borderColor: knit.gold },
  choiceText: { flex: 1, color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 14.5 },
  chosenText: { color: knit.white },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { minHeight: knit.touch, borderRadius: 22, borderWidth: 1, borderColor: knit.line, backgroundColor: knit.card, paddingHorizontal: 14, justifyContent: "center" },
  pillText: { flex: 0, fontSize: 13 },
  pressed: { opacity: 0.78 },
});
