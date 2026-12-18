import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { theme } from "../lib/theme";

/** Editorial hero, practitioners / collaboration (Unsplash, optimised). */
const HERO_IMAGE_URI =
  "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&w=960&q=80";

export type CoachRecruitModalProps = {
  visible: boolean;
  inviteCode: string | undefined;
  onClose: () => void;
  onShareInvite: () => void;
  onOpenSettings: () => void;
  onRemindLater: () => void;
  onNeverShowAgain: () => void;
};

export function CoachRecruitModal({
  visible,
  inviteCode,
  onClose,
  onShareInvite,
  onOpenSettings,
  onRemindLater,
  onNeverShowAgain,
}: CoachRecruitModalProps) {
  const insets = useSafeAreaInsets();
  const { height: windowH } = useWindowDimensions();
  const maxCardHeight = Math.min(windowH * 0.9, 720);
  const scrollMaxH = Math.max(220, Math.min(400, windowH * 0.38));

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.root}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={48} tint="dark" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.backdropFallback]} />
        )}

        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss overlay" />

        <View
          style={[
            styles.sheetWrap,
            {
              paddingTop: insets.top + 10,
              paddingBottom: insets.bottom + 14,
              paddingHorizontal: theme.spacing.md,
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={[styles.sheet, { maxHeight: maxCardHeight }]}>
            <View style={styles.heroBlock}>
                <Image
                  source={{ uri: HERO_IMAGE_URI }}
                  style={styles.heroImage}
                  contentFit="cover"
                  transition={220}
                />
                <View style={styles.heroScrim} />
                <View style={styles.heroGrain} />
                <View style={styles.heroTextBlock}>
                  <Text style={styles.heroKicker}>Referral programme</Text>
                  <View style={styles.heroRule} />
                  <Text style={styles.heroTitle}>Invite another coach</Text>
                  <Text style={styles.heroDeck}>
                    Earn more, invite another coach with your code. You earn{" "}
                    <Text style={styles.heroDeckStrong}>3% on their blood test sales for 12 months</Text> as soon as
                    they&apos;re on your link, <Text style={styles.heroDeckStrong}>even on the free plan</Text>.
                    Yearly Coach Pro is <Text style={styles.heroDeckStrong}>extra</Text>: a one-off £50 on top, not
                    required for the 3%.
                  </Text>
                </View>
              </View>

              <ScrollView
                style={[styles.scroll, { maxHeight: scrollMaxH }]}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                <Text style={styles.sectionLabel}>What you earn</Text>

                <View style={styles.perkRow}>
                  <View style={styles.perkCard}>
                    <View style={styles.perkIconWrap}>
                      <Ionicons name="analytics-outline" size={22} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.perkValue}>3%</Text>
                    <Text style={styles.perkTitle}>Blood tests</Text>
                    <Text style={styles.perkMeta}>
                      Their panel sales · 12 months from join · no Pro required · supplements excluded
                    </Text>
                  </View>
                  <View style={styles.perkCard}>
                    <View style={styles.perkIconWrap}>
                      <Ionicons name="gift-outline" size={22} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.perkValue}>+£50</Text>
                    <Text style={styles.perkTitle}>Add-on bonus</Text>
                    <Text style={styles.perkMeta}>
                      On top of the 3%, one-off when they choose Coach Pro paid annually (not monthly)
                    </Text>
                  </View>
                </View>

                <Text style={styles.bodyLead}>
                  They sign up as a coach using your invite code. You&apos;ll see the 3% referral lines in Products
                  regardless of which subscription they pick. The £50 only applies if they upgrade to{" "}
                  <Text style={styles.bodyLeadStrong}>yearly</Text> Coach Pro.
                </Text>

                {inviteCode ? (
                  <View style={styles.codePanel}>
                    <View style={styles.codePanelHeader}>
                      <Text style={styles.codePanelLabel}>Your invite code</Text>
                      <Ionicons name="key-outline" size={16} color={theme.colors.textMuted} />
                    </View>
                    <Text style={styles.codeMono} selectable>
                      {inviteCode}
                    </Text>
                  </View>
                ) : null}

                <Text style={styles.legal}>
                  Programme terms apply; rewards may change. Demo copy. Align with legal before launch.
                </Text>

                <TouchableOpacity
                  style={[styles.primaryBtn, !inviteCode && styles.primaryBtnDisabled]}
                  onPress={onShareInvite}
                  activeOpacity={0.9}
                  disabled={!inviteCode}
                >
                  <Ionicons name="share-outline" size={20} color={theme.colors.background} style={styles.btnIcon} />
                  <Text style={styles.primaryBtnText}>Share invite</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.secondaryBtn} onPress={onOpenSettings} activeOpacity={0.88}>
                  <Text style={styles.secondaryBtnText}>Open Settings · copy code</Text>
                </TouchableOpacity>

                <View style={styles.footerLinks}>
                  <TouchableOpacity onPress={onRemindLater} hitSlop={12} accessibilityRole="button">
                    <Text style={styles.footerLink}>Remind me later</Text>
                  </TouchableOpacity>
                  <View style={styles.footerDot} />
                  <TouchableOpacity onPress={onNeverShowAgain} hitSlop={12} accessibilityRole="button">
                    <Text style={styles.footerLinkMuted}>Don&apos;t show again</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>

              <TouchableOpacity
                style={styles.closeFab}
                onPress={onClose}
                hitSlop={16}
                accessibilityLabel="Close"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={22} color={theme.colors.text} />
              </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const HERO_H = 208;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdropFallback: {
    backgroundColor: "rgba(0,0,0,0.82)",
  },
  sheetWrap: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    maxWidth: theme.layout.maxReadableWidth,
    borderRadius: theme.borderRadius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.card,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 24 },
        shadowOpacity: 0.45,
        shadowRadius: 32,
      },
      android: { elevation: 20 },
      default: {},
    }),
  },
  heroBlock: {
    height: HERO_H,
    width: "100%",
    backgroundColor: theme.colors.surfaceDark,
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
  },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10, 10, 10, 0.62)",
  },
  heroGrain: {
    ...StyleSheet.absoluteFillObject,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(212,188,98,0.22)",
  },
  heroTextBlock: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  heroKicker: {
    color: theme.editorial.kickerColor,
    fontSize: theme.editorial.kickerSize,
    fontWeight: "600",
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
  },
  heroRule: {
    width: 36,
    height: 2,
    backgroundColor: theme.colors.primary,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    opacity: 0.85,
  },
  heroTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    letterSpacing: theme.letterSpacing.tight,
    lineHeight: theme.lineHeight.xl,
  },
  heroDeck: {
    color: theme.colors.primaryLight,
    fontSize: 13,
    lineHeight: 19,
    marginTop: theme.spacing.xs,
    opacity: 0.92,
    maxWidth: 340,
  },
  heroDeckStrong: {
    fontWeight: "800",
    color: theme.colors.text,
  },
  scroll: {},
  scrollContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  sectionLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
    letterSpacing: theme.letterSpacing.eyebrow,
    textTransform: "uppercase",
    marginBottom: theme.spacing.md,
  },
  perkRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  perkCard: {
    flex: 1,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    padding: theme.spacing.md,
    minHeight: 148,
  },
  perkIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(212,188,98,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.sm,
  },
  perkValue: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  perkTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    marginTop: 2,
  },
  perkMeta: {
    color: theme.colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    marginTop: theme.spacing.xs,
  },
  bodyLead: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: theme.editorial.bodyLineHeight,
    marginBottom: theme.spacing.lg,
  },
  bodyLeadStrong: {
    fontWeight: "800",
    color: theme.colors.text,
  },
  codePanel: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: "rgba(212,188,98,0.06)",
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  codePanelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.xs,
  },
  codePanelLabel: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  codeMono: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.lg,
    fontWeight: "800",
    letterSpacing: 2,
    fontFamily: Platform.select({
      ios: "DM Mono",
      android: "monospace",
      default: "monospace",
    }),
  },
  legal: {
    color: theme.colors.textMuted,
    fontSize: 10,
    lineHeight: 15,
    fontStyle: "italic",
    marginBottom: theme.spacing.lg,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingVertical: 14,
    minHeight: theme.layout.minTouchTarget,
  },
  primaryBtnDisabled: {
    opacity: 0.42,
  },
  btnIcon: {
    marginRight: theme.spacing.sm,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.sm,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: theme.spacing.sm,
    paddingVertical: 12,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.editorialWarmBorder,
    backgroundColor: theme.colors.editorialWarmFill,
    minHeight: 44,
  },
  secondaryBtnText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    marginTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  footerLink: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.xs,
    fontWeight: "700",
  },
  footerLinkMuted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: "600",
  },
  footerDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.colors.textMuted,
    opacity: 0.5,
  },
  closeFab: {
    position: "absolute",
    top: theme.spacing.sm,
    right: theme.spacing.sm,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
});
