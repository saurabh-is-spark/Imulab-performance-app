import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { theme } from "../lib/theme";

/** Compact entry for the navigation header: James assistant (results context, support, future store). */
export function AskJamesHeaderButton() {
  const router = useRouter();
  return (
    <TouchableOpacity
      style={styles.wrap}
      onPress={() => router.push("/coach" as never)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Ask James, IMULAB assistant"
    >
      <Ionicons name="sparkles" size={15} color={theme.colors.primary} />
      <Text style={styles.label}>Ask James</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginLeft: 4,
    paddingVertical: 6,
    paddingRight: 8,
  },
  label: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "700",
    fontFamily: theme.fonts.body,
  },
});
