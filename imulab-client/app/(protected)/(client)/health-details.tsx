import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { HealthQuestionField } from "../../../features/knit/HealthQuestionField";
import { KnitButton, KnitError } from "../../../features/knit/KnitParts";
import { KnitShell } from "../../../features/knit/KnitShell";
import { knit, neutral } from "../../../features/knit/tokens";
import { useProfile } from "../../../features/knit/useProfile";
import { emptyHealthScreening, healthQuestionsFor, isHealthAnswered } from "../../../lib/healthScreening";
import type { HealthScreening } from "../../../lib/types";

export default function HealthDetailsScreen() {
  const router = useRouter();
  const { profile, loading, save } = useProfile();
  const [draft, setDraft] = useState<HealthScreening | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const screening = draft ?? profile?.healthScreening ?? emptyHealthScreening();
  const questions = healthQuestionsFor({ biologicalSex: profile?.biologicalSex, cyclePattern: profile?.femaleHealth?.cyclePattern });

  async function submit() {
    if (questions.some(question => !isHealthAnswered(question, screening))) {
      setError("Answer every question. You can pick “Prefer not to say”.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await save({ healthScreening: screening });
      setDraft(null);
      router.navigate("/profile" as never);
    } catch {
      setError("Your answers could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KnitShell
      fabric={neutral("Health")}
      title="Your health answers."
      subtitle="These help keep supplement suggestions safe. They are kept on this device for now."
      back={{ label: "Your profile", href: "/profile" }}
      footer={loading ? undefined : (
        <>
          {error ? <KnitError>{error}</KnitError> : null}
          <KnitButton label={saving ? "Saving" : "Save answers"} onPress={() => void submit()} disabled={saving} />
        </>
      )}
    >
      {loading ? <ActivityIndicator color={knit.white} accessibilityLabel="Loading your answers" /> : questions.map(question => (
        <View key={question.id} style={styles.question}>
          <Text style={styles.title} accessibilityRole="header">{question.title}</Text>
          <Text style={styles.help}>{question.help}</Text>
          <HealthQuestionField question={question} screening={screening} onChange={setDraft} />
        </View>
      ))}
    </KnitShell>
  );
}

const styles = StyleSheet.create({
  question: { marginBottom: 28 },
  title: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 17, lineHeight: 23 },
  help: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 12.4, lineHeight: 18, marginTop: 5, marginBottom: 12 },
});
