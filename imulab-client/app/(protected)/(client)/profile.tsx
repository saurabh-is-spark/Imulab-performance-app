import { useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "../../../auth/AuthContext";
import { KnitButton, KnitRow, KnitTag } from "../../../features/knit/KnitParts";
import { KnitShell } from "../../../features/knit/KnitShell";
import { knit, neutral } from "../../../features/knit/tokens";
import { useProfile } from "../../../features/knit/useProfile";
import { emptyHealthScreening, healthQuestionsFor, isHealthAnswered } from "../../../lib/healthScreening";
import { dietOptions, sportOptions } from "../../../lib/profileOptions";

const NOT_ADDED = "Not added";
const labelOf = (options: { value: string; label: string }[], value?: string) => options.find(option => option.value === value)?.label ?? NOT_ADDED;

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, loading } = useProfile();
  const born = profile?.dateOfBirthIso
    ? new Date(`${profile.dateOfBirthIso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : NOT_ADDED;
  const questions = healthQuestionsFor({ biologicalSex: profile?.biologicalSex, cyclePattern: profile?.femaleHealth?.cyclePattern });
  const answered = questions.filter(question => isHealthAnswered(question, profile?.healthScreening ?? emptyHealthScreening())).length;

  return (
    <KnitShell
      fabric={neutral("Your profile")}
      title={user?.name ?? "Your profile"}
      subtitle={user?.email}
      back={{ label: "You", href: "/you" }}
      footer={<KnitButton label="Edit your details" onPress={() => router.push("/profile-edit" as never)} />}
    >
      {loading ? <ActivityIndicator color={knit.white} accessibilityLabel="Loading your profile" /> : (
        <>
          <KnitTag>About you</KnitTag>
          <KnitRow title="Date of birth" sub={born} />
          <KnitRow title="Biological sex" sub={profile?.biologicalSex === "female" ? "Female" : profile?.biologicalSex === "male" ? "Male" : NOT_ADDED} />
          <KnitRow title="Height and weight" sub={[profile?.heightCm && `${profile.heightCm} cm`, profile?.weightKg && `${profile.weightKg} kg`].filter(Boolean).join(" / ") || NOT_ADDED} last />
          <View style={styles.group}><KnitTag>Training and food</KnitTag></View>
          <KnitRow title="Main sport" sub={labelOf(sportOptions, profile?.primarySport)} />
          <KnitRow title="Diet" sub={profile?.dietStyle === "other" && profile.dietStyleOther ? profile.dietStyleOther : labelOf(dietOptions, profile?.dietStyle)} />
          <KnitRow title="Goals" sub={profile?.goals.map(goal => (goal === "Other" && profile.goalNotesOther) || goal).join(", ") || NOT_ADDED} />
          <KnitRow title="Recipe ideas" sub="Sample recipes. They do not check your allergies." last onPress={() => router.push("/profile-preview" as never)} />
          <View style={styles.group}><KnitTag>Health</KnitTag></View>
          <KnitRow title="Health answers" sub="Allergies, medicines and conditions" status={`${answered} of ${questions.length}`} statusColor={answered < questions.length ? knit.amber : knit.olive} last onPress={() => router.push("/health-details" as never)} />
        </>
      )}
    </KnitShell>
  );
}

const styles = StyleSheet.create({ group: { marginTop: 24 } });
