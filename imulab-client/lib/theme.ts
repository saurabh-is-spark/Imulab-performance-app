/**
 * IMULAB design tokens, tuned for dark-first health UX:
 * clear surface hierarchy, readable type scale, 48pt+ primary touch targets where possible.
 */
export const theme = {
  colors: {
    background: "#0c0c0c",
    /** Slightly lifted surfaces (inputs, nested blocks) */
    backgroundAlt: "#141414",
    /** Primary card surface, perceptibly above page bg (award-app “layer” clarity) */
    card: "#171717",
    cardSecondary: "#1a1a1a",
    /** Slightly brighter gold, reads better on OLED / matches 2024-25 “warm premium” UI trend */
    primary: "#d4bc62",
    primaryLight: "#f5f0dc",
    accent: "#d4bc62",
    accentMuted: "rgba(212,188,98,0.14)",
    brandSecondary: "#333333",
    orbA: "rgba(212,188,98,0.2)",
    orbB: "rgba(46, 46, 46, 0.4)",
    orbC: "rgba(255, 255, 255, 0.03)",
    success: "#4ade80",
    warning: "#f59e0b",
    danger: "#f87171",
    text: "#f0f0f0",
    textSecondary: "#b8b8b8",
    textMuted: "#9a9a9a",
    border: "#252525",
    borderSubtle: "#2e2e2e",
    accentBorder: "rgba(212,188,98,0.45)",
    surfaceDark: "#0a0a0a",
    surfaceDarker: "#1a1a1a",
    tabMuted: "#7f7f7f",
    textDim: "#a6a6a6",
    overlayStrong: "rgba(0, 0, 0, 0.6)",
    glassHighlight: "rgba(255, 255, 255, 0.06)",
    /**
     * Editorial “see-through” surfaces, align with `SlidingPillTabBar` / `FloatingTabBarBackground`
     * (neutral frost). Use instead of legacy teal `rgba(114,168,193,…)`.
     */
    editorialGlassFill: "rgba(255, 255, 255, 0.055)",
    editorialGlassBorder: "rgba(255, 255, 255, 0.09)",
    editorialGlassBorderSoft: "rgba(255, 255, 255, 0.06)",
    /** Secondary controls / pills, warm gold tint, not clinical blue */
    editorialWarmFill: "rgba(212, 188, 98, 0.14)",
    editorialWarmBorder: "rgba(212, 188, 98, 0.38)",
    chip: "rgba(212,188,98,0.14)",
    /**
     * Hero / modal scrims and glows: neutral or warm only (avoid blue moonlight RGB).
     */
    heroScrim: "rgba(8, 8, 8, 0.72)",
    heroGlowWarm: "rgba(212, 188, 98, 0.14)",
    /** Segmented control on dark hero (signup mode toggle) */
    heroSegmentFill: "rgba(28, 28, 28, 0.78)",
    heroSegmentBorder: "rgba(255, 255, 255, 0.1)",
    heroSegmentActiveFill: "rgba(212, 188, 98, 0.16)",
    heroSegmentActiveBorder: "rgba(212, 188, 98, 0.55)",
    /** Slate-ish borders on dark panels → warm neutral */
    panelBorderMuted: "rgba(255, 255, 255, 0.12)",
    panelBorderSoft: "rgba(255, 255, 255, 0.09)",
    optimal: "#4ade80",
    borderline: "#f59e0b",
    high: "#f87171",
    low: "#f59e0b",
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 18,
    xl: 24,
    xxl: 32,
  },
  /** Horizontal screen gutters & accessibility (≈ Apple HIG minimum 44pt; 48 for primary CTAs) */
  layout: {
    screenPadding: 20,
    cardPadding: 20,
    minTouchTarget: 48,
    maxReadableWidth: 560,
  },
  borderRadius: {
    sm: 10,
    md: 16,
    lg: 22,
    xl: 28,
    full: 9999,
  },
  fontSize: {
    xs: 14,
    sm: 16,
    md: 18,
    lg: 22,
    xl: 26,
    xxl: 34,
  },
  /** Line heights paired to scale, comfortable scanning on dark UI */
  lineHeight: {
    xs: 20,
    sm: 24,
    md: 26,
    lg: 30,
    xl: 34,
    xxl: 42,
  },
  letterSpacing: {
    tight: -0.35,
    normal: 0,
    label: 0.35,
    eyebrow: 1.6,
  },
  fontWeight: {
    normal: "400" as const,
    medium: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
  },
  fonts: {
    body: "DM Sans, system-ui",
    mono: "DM Mono, Menlo",
  },
  /** Motion aligned to “snappy but calm” product motion (Notion / iOS system curves) */
  motion: {
    entranceMs: 400,
  },
  /** Magazine-style programme blocks (coach copy on client) */
  editorial: {
    kickerColor: "rgba(255,255,255,0.38)",
    kickerSize: 11,
    ruleColor: "rgba(255,255,255,0.09)",
    bodyLineHeight: 22,
    /** Header blur, matches tab dock intensity feel */
    headerBlurIntensity: { ios: 32, android: 24 } as const,
  },
};
