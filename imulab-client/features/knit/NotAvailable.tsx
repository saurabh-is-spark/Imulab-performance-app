import { KnitMessage } from "./KnitParts";
import { KnitShell } from "./KnitShell";
import { placeOf } from "./routes";
import { isLayerId, layers, neutral } from "./tokens";

/** An honest stop for parts of the design that are not built yet. */
export function NotAvailable({ title, from }: { title: string; from?: string }) {
  return (
    <KnitShell fabric={isLayerId(from) ? layers[from] : neutral("IMULAB")} title={title} back={placeOf(from)} search={false}>
      <KnitMessage title="Not available yet" detail="This part of IMULAB is still to be built." />
    </KnitShell>
  );
}
