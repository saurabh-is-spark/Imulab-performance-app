# IMULAB — UI/UX principles (award-calibre dark health apps)

This app follows patterns common in **polished consumer health and productivity products** (clear hierarchy, calm motion, accessible type, obvious affordances)—without copying any single brand.

## Surfaces & depth

- **Page** (`colors.background`) is the darkest layer; **cards** (`colors.card`) sit one step up so content is scannable.
- **Hairline borders** (`StyleSheet.hairlineWidth` + `borderSubtle`) read cleaner than heavy 1px strokes on OLED dark UIs.
- **Soft elevation**: default cards use a light shadow on iOS / low `elevation` on Android; `elevated` is for hero panels only.

## Typography

- **Body** stays at **16px+** where possible (`fontSize.sm` / `md`).
- Use **`lineHeight`** from `theme.lineHeight` for multi-line blocks—tight lines on dark backgrounds feel cheaper and harder to read.
- **Eyebrows / labels**: slightly increased **`letterSpacing`** (`theme.letterSpacing.eyebrow`, `.label`) for caps and tab labels.

## Editorial blocks (coach programme on **Your plan**)

- **`theme.editorial`**: shared tokens for long-form care-plan copy — **`kickerColor`** / **`kickerSize`** (phase / date line), **`ruleColor`** (hairline under title), **`bodyLineHeight`** for readable paragraphs on dark UI.
- **`ProgrammeSectionCard`**: one block per section (training, nutrition): kicker → title → rule → body. Keeps partner-written programme visually distinct from product chips without a second design language.

## Navigation — tabs + stack back

- **Floating tab bar stays visible** across client hidden routes (`href: null` tabs). The **pill + icon focus** follow a logical anchor tab (see `lib/tabBarAnchor.ts`) so users always see which primary section they’re in.
- **Nested stacks** (partner **Clients**, **Admin**): back uses the same **kicker typography** as programme blocks (`editorialStackScreenOptions` + short **`headerBackTitle`** strings).

## Touch & motion

- **Minimum primary targets**: `theme.layout.minTouchTarget` (**48pt**) on login CTAs and key actions; Apple HIG minimum is 44pt— we bias slightly up for gloves / fatigue.
- **Press feedback**: `PressableScale` uses a **subtle** scale (0.98) + light haptics—motion should confirm, not distract.
- Tab bar uses **haptics** + spring scale on the custom tab button.

## Layout rhythm

- **Screen gutters**: `theme.layout.screenPadding` (**20**) for horizontal consistency (used by `ScreenScaffold` and login).
- **Card inset**: `theme.layout.cardPadding` (**20**) matches premium card spacing in reference apps.

## Colour & contrast

- Gold **primary** is for **action and focus**, not large fills—keeps energy on CTAs.
- **textSecondary** / **textMuted** were tuned for contrast on `#0c0c0c` / `#171717`; re-check if you change backgrounds.

## Pass 2 — “Modern loved” patterns (2024–25)

What users respond well to in **current** flagship apps (system UIs, Arc, Linear-style clarity, premium health):

- **Liquid / frosted dock**: **one** high-value blur surface — the **floating tab bar** (`expo-blur` + tint), not every card. Web uses a solid frosted fallback.
- **Snappier orchestration**: list/screen entrances use a **bezier ease-out** (`AnimatedEntrance`, `theme.motion.entranceMs`) instead of a long linear fade-up.
- **Brighter accent gold** (`#d4bc62`) for OLED punch without neon; chips/orbs follow the same hue.
- **Loading**: **shimmer sweep** on `SkeletonBlock` (streaming / social / banking apps pattern) vs a flat opacity breathe.
- **Primary CTA glow**: soft **coloured shadow** on the main login button (iOS) — subtle “magnetic” affordance.
- **Nav titles**: **17 semibold** (Apple-style large nav compact) on tab + admin stacks.
- **Card top edge**: hairline **highlight** (`rgba(255,255,255,~0.05)`) for a crisp “lit from above” module (bento / dashboard tiles).

## What we still avoid

- Blur on every surface (GPU, Android variance, readability).
- Font-size shrink below readable minimums for density.
- Full-screen refactors in one go — shared components lead; screens adopt tokens incrementally.

## References (patterns, not assets)

- **Apple Human Interface Guidelines** — layout margins, touch targets, legibility, **materials** (blur used sparingly).
- **Material 3** — elevation as semantic layers.
- **Category leaders** (Calm, Headspace, Nike Training Club, Apple Fitness+) — **one focal action per view**, generous spacing, restrained decoration.
- **Contemporary productivity** (Linear, Notion, Arc) — **calm motion curves**, dark shells with **one** accent family.

When in doubt: **subtract ornament, add whitespace and clearer type hierarchy.**
