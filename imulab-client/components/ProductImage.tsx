import { Image } from "expo-image";
import { memo, useEffect, useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  type ImageStyle,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import { theme } from "../lib/theme";

interface ProductImageProps {
  imageUrl?: string;
  fallbackImageUrl?: string;
  label: string;
  style?: StyleProp<ImageStyle>;
}

function normalizeCandidate(url: string): string {
  const trimmed = url.trim();
  const normalized = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
  return encodeURI(normalized);
}

function buildCandidates(primary?: string, fallback?: string): string[] {
  const raw = [primary, fallback].filter((entry): entry is string => !!entry);
  const expanded = raw.flatMap((entry) => {
    const options = [entry];
    if (entry.includes("?")) {
      options.push(entry.split("?")[0]);
    }
    if (entry.includes("https://www.esn.com")) {
      options.push(entry.replace("https://www.esn.com", "https://esn.com"));
    }
    if (entry.includes("https://esn.com")) {
      options.push(entry.replace("https://esn.com", "https://www.esn.com"));
    }
    return options;
  });
  const unique = new Set<string>();
  for (const entry of expanded) {
    unique.add(normalizeCandidate(entry));
  }
  return Array.from(unique);
}

export const ProductImage = memo(function ProductImage({
  imageUrl,
  fallbackImageUrl,
  label,
  style,
}: ProductImageProps) {
  const candidates = useMemo(
    () => buildCandidates(imageUrl, fallbackImageUrl),
    [fallbackImageUrl, imageUrl]
  );
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [candidates.length, imageUrl, fallbackImageUrl]);

  const current = candidates[index] ?? null;

  if (!current) {
    return (
      <View style={[styles.placeholder, style as StyleProp<ViewStyle>]}>
        <Text style={styles.placeholderText}>{label}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{
        uri: current,
        headers: {
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          "User-Agent": "Mozilla/5.0",
        },
      }}
      style={style}
      contentFit="cover"
      transition={220}
      onError={() => {
        setIndex((prev) => prev + 1);
      }}
    />
  );
});

const styles = StyleSheet.create({
  placeholder: {
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundAlt,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
  },
  placeholderText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    textAlign: "center",
    fontWeight: "700",
  },
});
