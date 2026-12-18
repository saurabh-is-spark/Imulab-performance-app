import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { theme } from "../lib/theme";

const CHART_PADDING = { top: 20, right: 20, bottom: 30, left: 40 } as const;
const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

interface DataPoint {
  date: string;
  value: number;
}

interface TrendChartProps {
  data: DataPoint[];
  markerName: string;
  unit: string;
  height?: number;
  width?: number;
}

export function TrendChart({
  data,
  markerName,
  unit,
  height = 140,
  width = 280,
}: TrendChartProps) {
  const chartWidth = width - CHART_PADDING.left - CHART_PADDING.right;
  const chartHeight = height - CHART_PADDING.top - CHART_PADDING.bottom;
  const reveal = useRef(new Animated.Value(0)).current;

  const { points, minVal, maxVal, pathLength, lastPoint } = useMemo(() => {
    if (!data.length) {
      return {
        points: "",
        minVal: 0,
        maxVal: 100,
        pathLength: 1,
        lastPoint: null as { x: number; y: number } | null,
      };
    }

    const values = data.map((d) => d.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const safeMin = min - range * 0.1;
    const safeMax = max + range * 0.1;
    const valRange = safeMax - safeMin;

    const pts = data.map((d, i) => {
      const x = CHART_PADDING.left + (i / (data.length - 1 || 1)) * chartWidth;
      const y =
        CHART_PADDING.top +
        chartHeight -
        ((d.value - safeMin) / valRange) * chartHeight;
      return { x, y };
    });

    const totalLength = pts.reduce((acc, point, index) => {
      if (index === 0) return 0;
      const prev = pts[index - 1];
      const dx = point.x - prev.x;
      const dy = point.y - prev.y;
      return acc + Math.sqrt(dx * dx + dy * dy);
    }, 0);

    return {
      points: pts.map((p) => `${p.x},${p.y}`).join(" "),
      minVal: safeMin,
      maxVal: safeMax,
      pathLength: Math.max(totalLength, 1),
      lastPoint: pts[pts.length - 1] ?? null,
    };
  }, [data, chartWidth, chartHeight]);

  useEffect(() => {
    reveal.setValue(0);
    Animated.timing(reveal, {
      toValue: 1,
      duration: 850,
      useNativeDriver: false,
    }).start();
  }, [reveal, points]);

  const strokeDashoffset = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [pathLength, 0],
  });

  if (!data.length) {
    return (
      <View style={[styles.container, { width, height }]}>
        <Text style={styles.empty}>Not enough data for trends</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { width, height }]}>
      <Text style={styles.title}>{markerName}</Text>
      <Svg width={width} height={height}>
        <Line
          x1={CHART_PADDING.left}
          y1={CHART_PADDING.top}
          x2={CHART_PADDING.left}
          y2={height - CHART_PADDING.bottom}
          stroke={theme.colors.border}
          strokeWidth={1}
        />
        <Line
          x1={CHART_PADDING.left}
          y1={height - CHART_PADDING.bottom}
          x2={width - CHART_PADDING.right}
          y2={height - CHART_PADDING.bottom}
          stroke={theme.colors.border}
          strokeWidth={1}
        />
        {points ? (
          <AnimatedPolyline
            points={points}
            fill="none"
            stroke={theme.colors.primary}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${pathLength} ${pathLength}`}
            strokeDashoffset={strokeDashoffset}
          />
        ) : null}
        {lastPoint ? (
          <Circle
            cx={lastPoint.x}
            cy={lastPoint.y}
            r={3}
            fill={theme.colors.accent}
          />
        ) : null}
      </Svg>
      <View
        style={[
          styles.labels,
          { paddingLeft: CHART_PADDING.left, paddingRight: CHART_PADDING.right },
        ]}
      >
        <Text style={styles.minLabel}>
          {minVal.toFixed(0)} {unit}
        </Text>
        <Text style={styles.maxLabel}>
          {maxVal.toFixed(0)} {unit}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "600",
    marginBottom: theme.spacing.xs,
  },
  empty: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: "center",
    padding: theme.spacing.lg,
  },
  labels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: theme.spacing.xs,
  },
  minLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  maxLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
});
