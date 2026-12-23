import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KnitIcon } from "./KnitIcon";
import { useTabBarSpace } from "./KnitTabBar";
import { knit, layerOrder, layers, type LayerId } from "./tokens";

// One photograph, cut along its real shadow grooves into five layers and an empty set. Every layer shares the same canvas.
const PLATE = require("../../assets/knit/layers/plate.png");
const CUTS: Record<LayerId, number> = {
  biology: require("../../assets/knit/layers/red.png"),
  nutrition: require("../../assets/knit/layers/blue.png"),
  mind: require("../../assets/knit/layers/sand.png"),
  training: require("../../assets/knit/layers/olive.png"),
  recovery: require("../../assets/knit/layers/charcoal.png"),
};
const CANVAS_RATIO = 1672 / 941;
const PEBBLE_TOP = 0.175;
const PEBBLE_CENTRE_X = 0.63;
const PEBBLE_CENTRE_Y = [0.3, 0.385, 0.475, 0.58, 0.695];
/** Where each leader line meets its layer, as a share of the artwork height. */
const LABEL_Y = [0.267, 0.372, 0.475, 0.579, 0.685];
const SEAMS = [0.337, 0.43, 0.531, 0.643];
// Real objects move a little. The photograph has no hidden sides, so the parting stays small.
const PART = 7;
const SPRING = { damping: 17, stiffness: 150, mass: 1 };

type Shared = { focus: SharedValue<number>; presence: SharedValue<number>; press: SharedValue<number>; intro: SharedValue<number> };

function Layer({ id, index, left, top, width, height, focus, presence, press, intro }: { id: LayerId; index: number; left: number; top: number; width: number; height: number } & Shared) {
  const motion = useAnimatedStyle(() => {
    const distance = index - focus.value;
    const near = Math.max(0, 1 - Math.abs(distance));
    const part = Math.max(-1, Math.min(1, distance)) * PART * presence.value;
    return {
      transform: [
        { translateY: part + (index - 2) * 4 * intro.value },
        { translateX: -near * 3 * presence.value },
        { scaleX: 1 + near * (0.018 * presence.value + 0.006 * press.value) },
        { scaleY: 1 + near * (0.018 * presence.value - 0.024 * press.value) },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{
        position: "absolute", left, top, width, height, zIndex: 10 - index,
        transformOrigin: [width * PEBBLE_CENTRE_X, height * PEBBLE_CENTRE_Y[index], 0],
      }, motion]}
    >
      <Image source={CUTS[id]} style={StyleSheet.absoluteFill} contentFit="fill" />
    </Animated.View>
  );
}

function Label({ id, index, top, focus, presence, onOpen }: { id: LayerId; index: number; top: number; focus: SharedValue<number>; presence: SharedValue<number>; onOpen: () => void }) {
  const layer = layers[id];
  const motion = useAnimatedStyle(() => {
    const distance = index - focus.value;
    const near = Math.max(0, 1 - Math.abs(distance));
    return {
      opacity: interpolate(presence.value, [0, 1], [1, 0.45 + near * 0.55]),
      transform: [{ translateY: Math.max(-1, Math.min(1, distance)) * PART * presence.value }],
    };
  });
  return (
    <Animated.View style={[styles.label, { top }, motion]}>
      <Pressable style={styles.labelTouch} onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${layer.name}. ${layer.summary}`}>
        <KnitIcon name={layer.icon} color={layer.accent} size={24} />
        <Text style={styles.labelText} maxFontSizeMultiplier={1.2}>{layer.name.toUpperCase()}</Text>
      </Pressable>
      <View style={[styles.leader, { backgroundColor: layer.accent }]} />
      <View style={[styles.dot, { backgroundColor: layer.accent }]} />
    </Animated.View>
  );
}

export function KnitHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const tabBarSpace = useTabBarSpace();
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState<LayerId | null>(null);

  const focus = useSharedValue(2);
  const presence = useSharedValue(0);
  const press = useSharedValue(0);
  const intro = useSharedValue(reducedMotion ? 0 : 1);
  const current = useRef<number | null>(null);

  // The artwork spans the full width. Spare height on tall phones is shared above and below it.
  const artWidth = width;
  const artHeight = artWidth * CANVAS_RATIO;
  const artLeft = 0;
  const artTop = Math.max(insets.top - 10, (height - tabBarSpace - artHeight) / 2 + 28);

  useEffect(() => {
    if (!reducedMotion) intro.set(withDelay(250, withSpring(0, { damping: 16, stiffness: 60 })));
  }, [intro, reducedMotion]);

  const rest = useCallback(() => {
    presence.set(withSpring(0, SPRING));
    press.set(withSpring(0, SPRING));
    current.current = null;
    setActive(null);
  }, [presence, press]);
  useFocusEffect(rest);

  const open = useCallback((id: LayerId) => router.push(`/layer/${id}` as never), [router]);
  const indexAt = useCallback((y: number) => {
    const index = SEAMS.findIndex(seam => y < artTop + artHeight * seam);
    return index === -1 ? layerOrder.length - 1 : index;
  }, [artHeight, artTop]);

  const scrub = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin(event => {
      const index = indexAt(event.absoluteY);
      current.current = index;
      focus.set(index);
      if (!reducedMotion) presence.set(withSpring(1, SPRING));
      press.set(withSpring(1, SPRING));
      setActive(layerOrder[index]);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    })
    .onUpdate(event => {
      const index = indexAt(event.absoluteY);
      if (index === current.current) return;
      current.current = index;
      focus.set(withSpring(index, SPRING));
      press.set(withSpring(0.3, SPRING));
      setActive(layerOrder[index]);
      void Haptics.selectionAsync();
    })
    .onFinalize(rest);

  // A press opens the layer. Running a finger over the stack only explores it.
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(12)
    .maxDuration(900)
    .onEnd((event, success) => {
      if (!success) return;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      open(layerOrder[indexAt(event.absoluteY)]);
    });

  return (
    <GestureHandlerRootView style={styles.root}>
      <Image source={PLATE} style={{ position: "absolute", left: artLeft, top: artTop, width: artWidth, height: artHeight }} contentFit="fill" />
      {layerOrder.map((id, index) => (
        <Layer key={id} id={id} index={index} left={artLeft} top={artTop} width={artWidth} height={artHeight} focus={focus} presence={presence} press={press} intro={intro} />
      ))}

      <GestureDetector gesture={Gesture.Simultaneous(scrub, tap)}>
        <View style={[styles.touch, { top: artTop + artHeight * PEBBLE_TOP - 16, height: artHeight * (0.775 - PEBBLE_TOP) + 32 }]} />
      </GestureDetector>

      {layerOrder.map((id, index) => (
        <Label key={id} id={id} index={index} top={artTop + artHeight * LABEL_Y[index] - 30} focus={focus} presence={presence} onOpen={() => open(id)} />
      ))}

      <Text style={[styles.brand, { top: insets.top + 12 }]} accessibilityRole="header" maxFontSizeMultiplier={1.3}>IMULAB</Text>
      <Pressable style={[styles.search, { top: insets.top + 46 }]} onPress={() => router.push("/search" as never)} accessibilityRole="button">
        <Ionicons name="search-outline" size={18} color={knit.white} />
        <Text style={styles.searchText} maxFontSizeMultiplier={1.3}>Search genes and markers</Text>
      </Pressable>

      {active ? (
        <Animated.Text
          key={active}
          entering={reducedMotion ? undefined : FadeIn.duration(220)}
          exiting={reducedMotion ? undefined : FadeOut.duration(160)}
          style={[styles.caption, { bottom: tabBarSpace + 66 }]}
          pointerEvents="none"
          maxFontSizeMultiplier={1.3}
        >
          {layers[active].summary}
        </Animated.Text>
      ) : null}

      <Pressable
        style={[styles.plan, { bottom: tabBarSpace }]}
        onPress={() => router.push("/performance-plan" as never)}
        accessibilityRole="button"
      >
        <Text style={styles.planText} maxFontSizeMultiplier={1.3}>Your Performance Plan</Text>
        <Ionicons name="chevron-forward" size={20} color={knit.white} />
      </Pressable>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050505" },
  touch: { position: "absolute", left: 0, right: 0, zIndex: 20 },
  brand: { position: "absolute", left: 27, color: knit.white, fontFamily: knit.fonts.regular, fontSize: 17, letterSpacing: 3.7, zIndex: 30 },
  search: {
    position: "absolute", left: 22, right: 22, minHeight: 44, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, zIndex: 30,
    backgroundColor: "rgba(28, 35, 28, 0.9)", borderWidth: 1, borderColor: knit.line,
  },
  searchText: { color: knit.white, fontFamily: knit.fonts.regular, fontSize: 14 },
  caption: { position: "absolute", left: 27, right: 27, textAlign: "center", color: knit.muted, fontFamily: knit.fonts.regular, fontSize: 13, zIndex: 30 },
  // Ends where the layers begin, about a third of the way across.
  label: { position: "absolute", left: 27, width: "26.4%", height: 44, zIndex: 25 },
  labelTouch: { minHeight: 44, marginRight: 8 },
  labelText: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 10, letterSpacing: 0.3, marginTop: 7 },
  leader: { position: "absolute", right: 3, top: 29.5, width: 25, height: 1 },
  dot: { position: "absolute", right: 0, top: 27.5, width: 5, height: 5, borderRadius: 2.5 },
  plan: {
    position: "absolute", left: 25, right: 25, minHeight: 56, borderRadius: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, zIndex: 30,
    backgroundColor: "rgba(25, 28, 24, 0.91)", borderWidth: 1, borderColor: "#74786D",
  },
  planText: { color: knit.white, fontFamily: knit.fonts.medium, fontSize: 17 },
});
