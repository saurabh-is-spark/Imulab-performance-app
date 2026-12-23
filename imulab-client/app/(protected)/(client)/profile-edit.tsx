import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { KnitButton, KnitChoices, KnitError, KnitField, KnitTag } from "../../../features/knit/KnitParts";
import { KnitShell } from "../../../features/knit/KnitShell";
import { knit, neutral } from "../../../features/knit/tokens";
import { useProfile } from "../../../features/knit/useProfile";
import { profileLimitProblems } from "../../../lib/profileLimits";
import { dietOptions, goalOptions, sportOptions } from "../../../lib/profileOptions";
import type { ClientOnboardingProfile } from "../../../lib/types";

export default function ProfileEditScreen() {
  const { profile, loading, save } = useProfile();
  return (
    loading ? (
      <KnitShell fabric={neutral("Your profile")} title="Edit your details." back={{ label: "Your profile", href: "/profile" }}>
        <ActivityIndicator color={knit.white} accessibilityLabel="Loading your details" />
      </KnitShell>
    ) : <EditForm key={profile?.updatedAt ?? "new"} profile={profile} save={save} />
  );
}

type Draft = Pick<ClientOnboardingProfile, "primarySport" | "dietStyle" | "goals"> & { height: string; weight: string; dietOther: string; goalOther: string };

function EditForm({ profile, save }: { profile: ClientOnboardingProfile | null; save: (updates: Partial<ClientOnboardingProfile>) => Promise<void> }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({
    height: profile?.heightCm?.toString() ?? "",
    weight: profile?.weightKg?.toString() ?? "",
    primarySport: profile?.primarySport,
    dietStyle: profile?.dietStyle,
    dietOther: profile?.dietStyleOther ?? "",
    goals: profile?.goals ?? [],
    goalOther: profile?.goalNotesOther ?? "",
  });
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const change = (next: Partial<Draft>) => setDraft(current => ({ ...current, ...next }));
  const numberFrom = (text: string) => (text.trim() ? Number(text.trim().replace(",", ".")) : undefined);

  async function submit() {
    const updates: Partial<ClientOnboardingProfile> & Pick<ClientOnboardingProfile, "goals"> = {
      heightCm: numberFrom(draft.height),
      weightKg: numberFrom(draft.weight),
      primarySport: draft.primarySport,
      dietStyle: draft.dietStyle,
      dietStyleOther: draft.dietStyle === "other" ? draft.dietOther.trim() || undefined : undefined,
      goals: draft.goals,
      goalNotesOther: draft.goals.includes("Other") ? draft.goalOther.trim() || undefined : undefined,
    };
    const found = profileLimitProblems(updates);
    setProblems(found);
    if (found.length > 0) return;
    setSaving(true);
    try {
      await save(updates);
      router.navigate("/profile" as never);
    } catch {
      setProblems(["Your details could not be saved. Please try again."]);
      setSaving(false);
    }
  }

  return (
    <KnitShell
      fabric={neutral("Your profile")}
      title="Edit your details."
      back={{ label: "Your profile", href: "/profile" }}
      footer={
        <>
          {problems.length > 0 ? <KnitError>{problems.join(" ")}</KnitError> : null}
          <KnitButton label={saving ? "Saving" : "Save"} onPress={() => void submit()} disabled={saving} />
        </>
      }
    >
      <View style={styles.pair}>
        <View style={styles.half}><KnitField label="Height, cm" value={draft.height} onChangeText={height => change({ height })} keyboardType="decimal-pad" /></View>
        <View style={styles.half}><KnitField label="Weight, kg" value={draft.weight} onChangeText={weight => change({ weight })} keyboardType="decimal-pad" /></View>
      </View>
      <View style={styles.group}>
        <KnitTag>Main sport</KnitTag>
        <KnitChoices compact choices={sportOptions} selected={draft.primarySport ? [draft.primarySport] : []}
          onPress={value => change({ primarySport: sportOptions.find(option => option.value === value && value !== draft.primarySport)?.value })} />
      </View>
      <View style={styles.group}>
        <KnitTag>Diet</KnitTag>
        <KnitChoices compact choices={dietOptions} selected={draft.dietStyle ? [draft.dietStyle] : []}
          onPress={value => change({ dietStyle: dietOptions.find(option => option.value === value && value !== draft.dietStyle)?.value })} />
        {draft.dietStyle === "other" ? <KnitField label="Describe your diet" value={draft.dietOther} onChangeText={dietOther => change({ dietOther })} maxLength={200} /> : null}
      </View>
      <View style={styles.group}>
        <KnitTag>Goals</KnitTag>
        <KnitChoices compact multiple choices={goalOptions.map(goal => ({ value: goal, label: goal }))} selected={draft.goals}
          onPress={goal => change({ goals: draft.goals.includes(goal) ? draft.goals.filter(item => item !== goal) : [...draft.goals, goal] })} />
        {draft.goals.includes("Other") ? <KnitField label="Your other goals" value={draft.goalOther} onChangeText={goalOther => change({ goalOther })} maxLength={1000} multiline /> : null}
      </View>
    </KnitShell>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
  group: { gap: 12, marginTop: 14 },
});
