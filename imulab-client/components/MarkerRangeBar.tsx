import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { buildMarkerScale } from "../lib/markerRange";
import { theme } from "../lib/theme";
import type { Marker, MarkerStatus } from "../lib/types";

function statusColor(status: MarkerStatus) {
  if (status === "optimal") return theme.colors.success;
  if (status === "borderline") return theme.colors.warning;
  return theme.colors.danger;
}

interface MarkerRangeBarProps {
  marker: Marker;
  variant?: "compact" | "detail";
}

export function MarkerRangeBar({ marker, variant = "compact" }: MarkerRangeBarProps) {
  const scale = useMemo(() => buildMarkerScale(marker), [marker]);
  if (!scale) return null;

  const needleColor = statusColor(marker.status);
  const trackHeight = variant === "detail" ? 14 : 10;
  const needleSize = variant === "detail" ? 16 : 12;

  return (
    <View style={styles.wrap}>
      <View style={[styles.track, { height: trackHeight }]}>
        {scale.standardBand ? (
          <View
            style={[
              styles.band,
              styles.standardBand,
              {
                left: `${scale.standardBand.left}%`,
                width: `${scale.standardBand.width}%`,
              },
            ]}
          />
        ) : null}
        {scale.performanceBand ? (
          <View
            style={[
              styles.band,
              styles.performanceBand,
              {
                left: `${scale.performanceBand.left}%`,
                width: `${scale.performanceBand.width}%`,
              },
            ]}
          />
        ) : null}
        <View
          style={[
            styles.needle,
            {
              left: `${scale.valuePct}%`,
              width: needleSize,
              height: needleSize,
              borderRadius: needleSize / 2,
              marginLeft: -needleSize / 2,
              top: (trackHeight - needleSize) / 2,
              backgroundColor: needleColor,
              borderColor: "#0c0c0c",
            },
          ]}
        />
      </View>
      {variant === "detail" && scale.ticks.length ? (
        <View style={styles.tickRow}>
          {scale.ticks.map((tick) => (
            <Text
              key={`${tick.label}-${tick.pct}`}
              style={[styles.tick, { left: `${tick.pct}%` }]}
            >
              {tick.label}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, styles.standardBand]} />
          <Text style={styles.legendText}>Standard</Text>
        </View>
        {marker.optimalRange ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, styles.performanceBand]} />
            <Text style={styles.legendText}>Performance</Text>
          </View>
        ) : null}
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: needleColor }]} />
          <Text style={styles.legendText}>Your result</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: theme.spacing.sm,
  },
  track: {
    borderRadius: theme.borderRadius.full,
    backgroundColor: "#242424",
    overflow: "visible",
    position: "relative",
  },
  band: {
    position: "absolute",
    top: 0,
    bottom: 0,
    borderRadius: theme.borderRadius.full,
  },
  standardBand: {
    backgroundColor: "rgba(212, 188, 98, 0.38)",
  },
  performanceBand: {
    backgroundColor: "rgba(74, 222, 128, 0.62)",
  },
  needle: {
    position: "absolute",
    borderWidth: 2,
    zIndex: 2,
  },
  tickRow: {
    height: 16,
    marginTop: 6,
    position: "relative",
  },
  tick: {
    position: "absolute",
    color: theme.colors.textMuted,
    fontSize: 10,
    fontFamily: theme.fonts.mono,
    marginLeft: -12,
    width: 24,
    textAlign: "center",
  },
  legend: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendSwatch: {
    width: 12,
    height: 8,
    borderRadius: 2,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.2,
    textTransform: "uppercase",
    fontFamily: theme.fonts.body,
  },
});
