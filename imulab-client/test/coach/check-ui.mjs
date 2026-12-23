import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import ts from "typescript";

const clientRoot = new URL("../../", import.meta.url);

function compile(relativePath, resolveImport) {
  const filename = new URL(relativePath, clientRoot);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename.pathname,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Script(compiled.outputText, { filename: filename.pathname }).runInNewContext({ exports, require: resolveImport });
  return exports;
}

const theme = compile("lib/theme.ts", () => { throw new Error("Unexpected theme import"); }).theme;
const coach = { id: "fixture-coach", name: "Fixture Coach", role: "partner" };
const athlete = { id: "fixture-athlete", name: "Synthetic Athlete", email: "athlete@example.invalid", role: "client" };

async function renderScreen(relativePath, apiOverrides = {}) {
  const state = [];
  const effects = [];
  const destinations = [];
  let cursor = 0;
  let mounted = false;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!mounted) state[index] = initial;
      return [state[index], (value) => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
    },
    useEffect(effect) { if (!mounted) effects.push(effect); },
    useMemo(factory) { return factory(); },
  };
  const api = {
    getClientsByPartnerId: async () => [],
    getPartnerClientInvites: async () => [],
    getPartnerMetrics: async () => ({ clientCount: 0, totalPanels: 0, totalRevenue: 0, commissionEarned: 0 }),
    getPartnerCoachWorkspace: async () => null,
    getPartnerCommissionSummary: async () => null,
    getPartnerCommissionLedger: async () => [],
    getCarePlansForPartnerClient: async () => [],
    getPanelsForPartnerClient: async () => [],
    ...apiOverrides,
  };
  const element = (type, props) => ({ type, props });
  const Screen = compile(relativePath, (specifier) => {
    if (specifier === "react") return react;
    if (specifier === "react/jsx-runtime") return { jsx: element, jsxs: element };
    if (specifier === "react-native") return {
      View: "View", Text: "Text", TextInput: "TextInput", TouchableOpacity: "TouchableOpacity",
      StyleSheet: { create: (styles) => styles },
      Alert: { alert: () => assert.fail("Unexpected alert") },
      Linking: { openURL: () => assert.fail("External link attempted") },
      Share: { share: () => assert.fail("Sharing attempted") },
    };
    if (specifier === "expo-router") return { useRouter: () => ({ push: (destination) => destinations.push(destination) }) };
    if (specifier === "expo-image") return { Image: "Image" };
    if (specifier === "expo-secure-store") return { getItemAsync: async () => "1" };
    if (specifier === "expo-router/react-navigation") return { useHeaderHeight: () => 0 };
    if (specifier === "@expo/vector-icons") return { Ionicons: "Ionicons" };
    if (specifier.endsWith("/auth/AuthContext")) return { useAuth: () => ({ user: coach }) };
    if (specifier.endsWith("/services/api")) return api;
    if (specifier.endsWith("/lib/theme")) return { theme };
    if (specifier.endsWith("/lib/currency")) return { formatGbp: (amount) => `GBP ${amount}` };
    if (specifier.endsWith("/lib/tabBarStyles")) return { TAB_BAR_BOTTOM_PADDING: 0 };
    if (specifier.includes("/components/")) {
      const name = specifier.split("/").at(-1);
      return { [name]: name };
    }
    throw new Error(`Unexpected import: ${specifier}`);
  }).default;
  Screen();
  mounted = true;
  effects.forEach((effect) => effect());
  await new Promise((resolve) => setImmediate(resolve));
  function render() {
    cursor = 0;
    return Screen();
  }
  return { tree: render(), render, destinations };
}

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...nodes(tree.props?.children)];
}

function textOf(tree) {
  if (Array.isArray(tree)) return tree.map(textOf).join("");
  if (typeof tree === "string" || typeof tree === "number") return String(tree);
  return tree && typeof tree === "object" ? textOf(tree.props?.children) : "";
}

const dashboardPath = "app/(protected)/(partner)/index.tsx";
const rosterPath = "app/(protected)/(partner)/clients/index.tsx";
const emptyDashboard = await renderScreen(dashboardPath);
assert.match(textOf(emptyDashboard.tree), /0 pending/);
assert.match(textOf(emptyDashboard.tree), /No pending tasks/);
assert.match(textOf(emptyDashboard.tree), /No clients yet/);
assert.doesNotMatch(textOf(emptyDashboard.tree), /John Doe|Jane Doe/);

const idleDashboard = await renderScreen(dashboardPath, { getClientsByPartnerId: async () => [athlete] });
assert.match(textOf(idleDashboard.tree), /Synthetic Athlete/);
assert.match(textOf(idleDashboard.tree), /0 pending/);
assert.doesNotMatch(textOf(idleDashboard.tree), /John Doe|Jane Doe|No clients yet/);

const populatedDashboard = await renderScreen(dashboardPath, {
  getClientsByPartnerId: async () => [athlete],
  getPanelsForPartnerClient: async () => [{ id: "fixture-panel", name: "Synthetic panel", date: new Date().toISOString(), markers: [] }],
});
assert.match(textOf(populatedDashboard.tree), /1 pending/);
assert.match(textOf(populatedDashboard.tree), /Synthetic panel uploaded and ready for review/);
assert.doesNotMatch(textOf(populatedDashboard.tree), /No pending tasks/);
nodes(populatedDashboard.tree).find((node) => node.type === "TouchableOpacity" && textOf(node) === "Open").props.onPress();
assert.equal(populatedDashboard.destinations[0].params.clientId, athlete.id);

const emptyRoster = await renderScreen(rosterPath);
assert.match(textOf(emptyRoster.tree), /No clients yet/);
assert.doesNotMatch(textOf(emptyRoster.tree), /Try a different filter/);

const populatedRoster = await renderScreen(rosterPath, {
  getClientsByPartnerId: async () => [{ ...athlete, avatarUrl: `https://example.invalid/avatar?email=${athlete.email}` }],
  getPartnerClientInvites: async () => [{
    id: "fixture-invite", clientFirstName: "Synthetic", clientLastName: "Invitee",
    clientEmail: "invitee@example.invalid", status: "pending", inviteCode: "FIXTURE", createdAt: "2026-09-18T12:00:00Z",
  }],
});
assert.match(textOf(populatedRoster.tree), /Synthetic Athlete/);
assert.match(textOf(populatedRoster.tree), /Synthetic Invitee/);
assert.ok(nodes(populatedRoster.tree).some((node) => node.type === "Text" && textOf(node) === "SA"));
assert.ok(nodes(populatedRoster.tree).some((node) => node.type === "Text" && textOf(node) === "SI"));
assert.equal(nodes(populatedRoster.tree).filter((node) => node.type === "Image").length, 0);
nodes(populatedRoster.tree).find((node) => node.type === "PressableScale" && textOf(node).includes(athlete.email)).props.onPress();
assert.equal(populatedRoster.destinations[0].params.clientId, athlete.id);
const search = nodes(populatedRoster.tree).find((node) => node.type === "TextInput" && node.props.placeholder === "Search client name or email");
search.props.onChangeText("no-such-client");
assert.match(textOf(populatedRoster.render()), /No clients match this filter/);

console.log("COACH-01 passed: empty roster/tasks, real rows/tasks/navigation, local active/invite initials, no avatar images/requests, filtered empty state. Screen functions use stubbed hooks/native components and synthetic APIs; no device or server integration is exercised.");
