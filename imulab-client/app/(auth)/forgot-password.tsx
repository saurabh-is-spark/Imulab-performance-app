import { KnitMessage } from "../../features/knit/KnitParts";
import { KnitShell } from "../../features/knit/KnitShell";
import { entryFabric } from "../../features/knit/tokens";

/** Needs our own login service (ACTION_PLAN Phase 4). Until then it does not pretend to send an email. */
export default function ForgotPasswordScreen() {
  return (
    <KnitShell fabric={entryFabric} section="Your account" title="Reset your password." back={{ label: "Sign in", href: "/login" }} search={false} tabs={false}>
      <KnitMessage title="Not available yet" detail="Password reset arrives with the new IMULAB login. No email has been sent." />
    </KnitShell>
  );
}
