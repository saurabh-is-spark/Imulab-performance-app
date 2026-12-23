import { useAuth } from "../../../auth/AuthContext";
import { KnitMenu } from "../../../features/knit/KnitMenu";
import { KnitButton } from "../../../features/knit/KnitParts";
import { neutral } from "../../../features/knit/tokens";

/** Every existing member feature stays reachable from here while its new design is built. */
const rows = [
  { title: "Your profile", sub: "Your details, training and goals", href: "/profile" },
  { title: "Health answers", sub: "Allergies, medicines and conditions", href: "/health-details" },
  { title: "Your coach", sub: "Link or manage your coach", href: "/link-partner" },
  { title: "Sharing and consent", sub: "Choose what each coach can see", href: "/consent-center" },
  { title: "Share results", sub: "Send a report to your coach", href: "/share-results" },
  { title: "Order a blood test", sub: "Choose a test", href: "/order-blood-test" },
  { title: "Retest calendar", sub: "When to test again", href: "/retest-calendar" },
  { title: "Ask James", sub: "IMULAB assistant", href: "/coach" },
  { title: "Settings", sub: "App lock, privacy and support", href: "/settings" },
];

export default function YouScreen() {
  const { signOut } = useAuth();
  return <KnitMenu origin="you" fabric={neutral("You")} title="You." subtitle="Your account, coach and data" rows={rows} footer={<KnitButton label="Sign out" secondary onPress={signOut} />} />;
}
