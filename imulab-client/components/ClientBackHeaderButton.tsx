import { useRouter } from "expo-router";
import { Pressable, Text } from "react-native";
import { theme } from "../lib/theme";

export function ClientBackHeaderButton({ label = "Back" }: { label?: string }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.back()}
      style={{ paddingLeft: 8, paddingVertical: 8 }}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <Text style={{ color: theme.colors.primary, fontSize: 16, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
