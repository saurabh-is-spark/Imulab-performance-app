import { Stack } from "expo-router";
import { editorialStackScreenOptions } from "../../../../lib/editorialStackOptions";

export default function ClientsLayout() {
  return (
    <Stack screenOptions={editorialStackScreenOptions}>
      <Stack.Screen
        name="index"
        options={{ title: "Clients", headerBackVisible: false }}
      />
      <Stack.Screen
        name="client-results"
        options={{
          title: "Client Results",
          headerBackTitle: "Clients",
        }}
      />
      <Stack.Screen
        name="recommend-plan"
        options={{
          title: "Supplement Plan Builder",
          headerBackTitle: "Results",
        }}
      />
      <Stack.Screen
        name="plan-review"
        options={{
          title: "Recommend Supplements & Retest",
          headerBackTitle: "Plan builder",
        }}
      />
    </Stack>
  );
}
