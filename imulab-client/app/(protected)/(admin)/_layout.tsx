import { Redirect, Stack } from "expo-router";
import { useAuth } from "../../../auth/AuthContext";
import { editorialStackScreenOptions } from "../../../lib/editorialStackOptions";
import { homeRouteForRole } from "../../../lib/roleRouting";

export default function AdminLayout() {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role !== "admin") {
    return <Redirect href={homeRouteForRole(user.role)} />;
  }

  return (
    <Stack screenOptions={{ ...editorialStackScreenOptions, headerShown: true }}>
      <Stack.Screen
        name="index"
        options={{ title: "Admin", headerBackVisible: false }}
      />
      <Stack.Screen
        name="assign-client"
        options={{
          title: "Assign client",
          headerBackTitle: "Console",
        }}
      />
      <Stack.Screen
        name="wearables"
        options={{
          title: "Wearables",
          headerBackTitle: "Console",
        }}
      />
      <Stack.Screen
        name="payouts"
        options={{
          title: "Payouts",
          headerBackTitle: "Console",
        }}
      />
      <Stack.Screen
        name="email-broadcast"
        options={{
          title: "Email broadcast",
          headerBackTitle: "Console",
        }}
      />
    </Stack>
  );
}
