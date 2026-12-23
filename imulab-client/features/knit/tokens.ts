import type { KnitIconName } from "./KnitIcon";

/**
 * Values from the chosen design system: output/app-product-journey-v4/source/build_journey.py,
 * as used by output/home-screens-20261110/app-screens. The design canvas is 390 by 780.
 */
export const knit = {
  white: "#F8F5EE",
  muted: "#B9BDB3",
  ink: "#101210",
  night: "#0D0F0D",
  card: "#1C231C",
  line: "#363C34",
  outline: "#60665B",
  gold: "#DFCBA6",
  olive: "#B0BE78",
  amber: "#F0BA7B",
  fonts: { regular: "Manrope", medium: "Manrope Medium" },
  /** Screen edge to panel, and panel edge to content. */
  gutter: 18,
  inset: 11,
  touch: 44,
} as const;

export type LayerId = "biology" | "nutrition" | "mind" | "training" | "recovery";

export type LayerRow = { title: string; sub: string; href?: string };

/** What a screen needs to sit inside a fabric: its section label, accent and artwork. */
export type Fabric = { id: string; name: string; accent: string; art: number };

export type Layer = Fabric & {
  id: LayerId;
  title: string;
  summary: string;
  icon: KnitIconName;
  rows: LayerRow[];
  cta: string;
};

/** A row without href has no screen yet. It opens the "Not available yet" page, never a dead end. */
export const layers: Record<LayerId, Layer> = {
  biology: {
    id: "biology", name: "Biology", title: "Your biology.", summary: "Blood, genetic and microbiome", accent: "#FF5049", icon: "blood",
    art: require("../../assets/knit/biology.jpg"),
    rows: [], // Biology has its own hub: BiologyHub.tsx
    cta: "Open blood results",
  },
  nutrition: {
    id: "nutrition", name: "Nutrition", title: "Your nutrition plan.", summary: "Meals and supplements", accent: "#B0BE78", icon: "nutrition",
    art: require("../../assets/knit/nutrition.jpg"),
    rows: [
      { title: "Today's meals", sub: "Breakfast, lunch, dinner and a session snack" },
      { title: "Supplements", sub: "Your supplement plan", href: "/stack" },
      { title: "Your progress", sub: "Changes over time" },
    ],
    cta: "Open your supplements",
  },
  mind: {
    id: "mind", name: "Mind", title: "Your mind.", summary: "Guided practice and focus", accent: "#C9C5D1", icon: "mind",
    art: require("../../assets/knit/knit.jpg"),
    rows: [
      { title: "Daily visualisations", sub: "Choose a guided practice" },
      { title: "Prepare for a race", sub: "Race-day and goal packs" },
      { title: "Meet Maya", sub: "Her approach and your access" },
    ],
    cta: "Start your practice",
  },
  training: {
    id: "training", name: "Training", title: "Your training week.", summary: "Sessions and feedback", accent: "#DFCBA6", icon: "training",
    art: require("../../assets/knit/training.jpg"),
    rows: [
      { title: "Today's session", sub: "Your planned workout" },
      { title: "Your coach", sub: "Link or manage your coach", href: "/link-partner" },
      { title: "Your progress", sub: "Workload and performance" },
    ],
    cta: "Open your coach",
  },
  recovery: {
    id: "recovery", name: "Recovery", title: "Your recovery.", summary: "Sleep, HRV and wearables", accent: "#75BCE7", icon: "recovery",
    art: require("../../assets/knit/recovery.jpg"),
    rows: [
      { title: "Last night", sub: "Sleep, heart rate and HRV" },
      { title: "Connected devices", sub: "What your wearable shares", href: "/device-health" },
      { title: "Your trends", sub: "Sleep and HRV over time" },
    ],
    cta: "Open connected devices",
  },
};

/** The neutral fabric, for screens that bring the layers together. */
export const neutral = (name: string): Fabric => ({ id: name.toLowerCase(), name, accent: knit.gold, art: require("../../assets/knit/knit.jpg") });

/** All five colours, for the way in: launch, sign-in and setup. */
export const entryFabric: Fabric = { id: "entry", name: "Welcome", accent: knit.gold, art: require("../../assets/knit/connected.jpg") };

/** Top to bottom on Home. */
export const layerOrder: LayerId[] = ["biology", "nutrition", "mind", "training", "recovery"];
export const isLayerId = (value: unknown): value is LayerId => typeof value === "string" && Object.hasOwn(layers, value);
