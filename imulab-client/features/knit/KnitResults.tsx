import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { Marker } from "../../lib/types";
import { KnitButton, KnitMessage } from "./KnitParts";
import { KnitShell } from "./KnitShell";
import { parseRange, positionIn, type Range } from "./ranges";
import { knit, layers } from "./tokens";
import { usePanels, type PanelsFailure } from "./usePanels";

const LAB = "#8C9B73";
const PERFORMANCE = knit.gold;

const failures: Record<PanelsFailure, { title: string; detail?: string }> = {
  denied: { title: "Results are not switched on for your account yet", detail: "IMULAB turns this on once your first test is arranged. Nothing is missing from your account." },
  signin: { title: "Please sign in again to see your results" },
  unavailable: { title: "We could not load your results", detail: "Check your connection and try again." },
};

function Band({ range, color, domain }: { range: Range | null; color: string; domain: number }) {
  return (
    <View style={styles.track}>
      {range ? <View style={[styles.fill, { backgroundColor: color, left: `${(range.low / domain) * 100}%`, width: `${((range.high - range.low) / domain) * 100}%` }]} /> : null}
    </View>
  );
}

function MarkerRow({ marker, onPress }: { marker: Marker; onPress: () => void }) {
  const lab = parseRange(marker.referenceRange);
  const performance = parseRange(marker.optimalRange);
  const numeric = marker.numeric !== false;
  const domain = Math.max(marker.value, lab?.high ?? 0, performance?.high ?? 0, 1) * 1.1;
  const labText = !numeric ? "This result cannot be charted. See your laboratory report."
    : lab ? `${positionIn(marker.value, lab)} the lab range, ${lab.low} to ${lab.high}` : `Lab range: ${marker.referenceRange || "not supplied"}`;
  const performanceText = numeric && performance ? `${positionIn(marker.value, performance)} the draft performance range, ${performance.low} to ${performance.high}` : null;
  const value = numeric ? String(marker.value) : marker.rawResult ?? "Not reported";
  return (
    <Pressable
      style={({ pressed }) => [styles.marker, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[`${marker.name}, ${value} ${numeric ? marker.unit : ""}`, labText, performanceText].filter(Boolean).join(". ")}
    >
      <View style={styles.head}>
        <Text style={styles.name}>{marker.name}</Text>
        <Text style={styles.value}>{value}</Text>
        {numeric ? <Text style={styles.unit}>{marker.unit}</Text> : null}
      </View>
      {numeric && (lab || performance) ? (
        <View style={styles.bands}>
          <Band range={lab} color={LAB} domain={domain} />
          {performance ? <Band range={performance} color={PERFORMANCE} domain={domain} /> : null}
          <View style={[styles.needle, { left: `${(marker.value / domain) * 100}%` }]} />
        </View>
      ) : null}
      <Text style={styles.note}>{labText}</Text>
      {performanceText ? <Text style={[styles.note, { color: PERFORMANCE }]}>{performanceText}</Text> : null}
    </Pressable>
  );
}

export function KnitResults() {
  const router = useRouter();
  const { panels, latest, failed, reload } = usePanels();
  const date = latest ? new Date(latest.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : undefined;
  const hasPerformance = latest?.markers.some(marker => parseRange(marker.optimalRange));
  const openPanel = () => { if (latest) router.push({ pathname: "/panel/[id]", params: { id: latest.id } } as never); };
  const report = latest?.reportState === "corrected" ? "Corrected by the laboratory. " : latest?.reportState === "partial" ? "Partial report, more results to come. " : "";

  return (
    <KnitShell
      fabric={layers.biology}
      section="Biology / Blood"
      title="Your blood results."
      subtitle={latest && !failed ? `${latest.name} / ${date} / ${latest.markers.length} markers` : undefined}
      back={{ label: "Biology", href: "/layer/biology" }}
      footer={latest && !failed ? <KnitButton label="Open the full report" onPress={openPanel} /> : undefined}
    >
      {failed ? (
        <KnitMessage {...failures[failed]} action={failed === "unavailable" ? { label: "Try again", onPress: reload } : undefined} />
      ) : panels === null ? (
        <ActivityIndicator color={knit.white} style={styles.loading} accessibilityLabel="Loading your results" />
      ) : !latest ? (
        <KnitMessage
          title="No results yet"
          detail="Your blood results will appear here once your first test is back."
          action={{ label: "Order a blood test", onPress: () => router.push("/order-blood-test" as never) }}
        />
      ) : (
        <>
          <Text style={styles.review}>{report}{latest.review?.status === "reviewed" ? "Reviewed by a practitioner." : "Not yet reviewed by a practitioner."}</Text>
          <View style={styles.legend}>
            <View style={styles.key}><View style={[styles.swatch, { backgroundColor: LAB }]} /><Text style={styles.note}>Lab range</Text></View>
            {hasPerformance ? <View style={styles.key}><View style={[styles.swatch, { backgroundColor: PERFORMANCE }]} /><Text style={styles.note}>Performance, draft</Text></View> : null}
          </View>
          {latest.markers.map(marker => <MarkerRow key={marker.id} marker={marker} onPress={openPanel} />)}
          {hasPerformance ? <Text style={styles.draft}>Performance ranges are drafts. Clinical review pending.</Text> : null}
        </>
      )}
    </KnitShell>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 40 },
  review: { color: knit.amber, fontFamily: knit.fonts.regular, fontSize: 12.4 },
  legend: { flexDirection: "row", gap: 18, marginTop: 12 },
  key: { flexDirection: "row", alignItems: "center", gap: 7 },
  swatch: { width: 14, height: 6, borderRadius: 3 },
  marker: { paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: knit.line, gap: 5 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  name: { flex: 1, color: knit.white, fontFamily: knit.fonts.medium, fontSize: 16 },
  value: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 20 },
  unit: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 11 },
  bands: { gap: 5, marginVertical: 6 },
  track: { height: 6, borderRadius: 3, backgroundColor: knit.line, overflow: "hidden" },
  fill: { position: "absolute", top: 0, bottom: 0, borderRadius: 3 },
  needle: { position: "absolute", top: -4, bottom: -4, width: 2, marginLeft: -1, borderRadius: 1, backgroundColor: knit.white },
  note: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 11.8 },
  draft: { color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 11.8, marginTop: 14 },
  pressed: { opacity: 0.78 },
});
