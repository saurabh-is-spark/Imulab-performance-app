import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { backendRuntimeMode } from "../../services/backend";
import { alexMorgan } from "./demo/alexMorgan";
import { KnitButton, KnitRow, KnitTag } from "./KnitParts";
import { KnitShell } from "./KnitShell";
import { outsideLabRange } from "./ranges";
import { notAvailable } from "./routes";
import { knit, layers } from "./tokens";
import { usePanels } from "./usePanels";

const demo = backendRuntimeMode === "demo" ? alexMorgan : null;
const formatDate = (iso: string, year = false) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });

export function BiologyHub() {
  const router = useRouter();
  const { panels, latest, failed } = usePanels();
  const go = (href: unknown) => router.push(href as never);
  const loading = panels === null && !failed;

  const outside = latest ? outsideLabRange(latest.markers) : 0;
  const bloodDetail = failed ? "We could not load your results"
    : loading ? "Loading your results"
    : latest ? `${latest.markers.length} markers / ${outside ? `${outside} outside the lab range` : "none outside the lab range"}`
    : "No results yet";
  const review = latest ? (latest.review?.status === "reviewed" ? "reviewed" : "not yet reviewed") : null;

  return (
    <KnitShell
      fabric={layers.biology}
      title={layers.biology.title}
      subtitle={latest ? `${latest.name} / ${formatDate(latest.date, true)} / ${review}` : layers.biology.summary}
      back={{ label: "Home", href: "/" }}
      footer={<KnitButton
        label={latest || loading || failed ? "Open blood results" : "Order a blood test"}
        onPress={() => go(latest || loading || failed ? "/results" : "/order-blood-test")}
      />}
    >
      <KnitRow title="Blood results" sub={bloodDetail} status={latest ? formatDate(latest.date) : undefined} onPress={() => go("/results")} />
      <KnitRow
        title="Genetic report"
        sub={demo ? `${demo.genetics.variants} variants explained` : "Not available yet"}
        status={demo?.genetics.status}
        statusColor={knit.olive}
        onPress={() => go(notAvailable("Genetic report", "biology"))}
      />
      <KnitRow
        title="Microbiome"
        sub={demo ? demo.microbiome.detail : "Not available yet"}
        status={demo?.microbiome.status}
        statusColor={knit.amber}
        last
        onPress={() => go(notAvailable("Microbiome", "biology"))}
      />
      {loading ? <ActivityIndicator color={knit.muted} accessibilityLabel="Loading your results" /> : null}
      {demo ? (
        <>
          <Pressable
            style={({ pressed }) => [styles.learn, pressed && styles.pressed]}
            onPress={() => go(notAvailable(demo.learn.title, "biology"))}
            accessibilityRole="button"
          >
            <View style={styles.portrait}><Text style={styles.initials}>{demo.learn.initials}</Text></View>
            <View style={styles.learnText}>
              <KnitTag>{`Learn / ${demo.learn.author}`}</KnitTag>
              <Text style={styles.learnTitle}>{demo.learn.title}</Text>
              <Text style={styles.learnDetail}>{demo.learn.detail}</Text>
            </View>
          </Pressable>
          <Pressable style={styles.retest} onPress={() => go("/retest-calendar")} accessibilityRole="button">
            <Text style={styles.retestText}>{demo.retest}</Text>
          </Pressable>
        </>
      ) : null}
    </KnitShell>
  );
}

const styles = StyleSheet.create({
  learn: { marginTop: 20, flexDirection: "row", alignItems: "center", gap: 14, padding: 15, borderRadius: 14, backgroundColor: knit.card },
  portrait: { width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", backgroundColor: knit.ink, borderWidth: 1, borderColor: knit.line },
  initials: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 16 },
  learnText: { flex: 1, gap: 6 },
  learnTitle: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 14, lineHeight: 18 },
  learnDetail: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 11.5 },
  retest: { minHeight: knit.touch, justifyContent: "center", marginTop: 10 },
  retestText: { color: knit.gold, fontFamily: knit.fonts.regular, fontSize: 12.6 },
  pressed: { opacity: 0.78 },
});
