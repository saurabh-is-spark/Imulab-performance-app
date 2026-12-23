import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { KnitRow } from "./KnitParts";
import { KnitShell } from "./KnitShell";
import { notAvailable, type Origin } from "./routes";
import type { Fabric, LayerRow } from "./tokens";

/** A tab's first screen: a title and a list of places to go. */
export function KnitMenu({ origin, fabric, title, subtitle, rows, footer }: { origin: Origin; fabric: Fabric; title: string; subtitle: string; rows: LayerRow[]; footer?: ReactNode }) {
  const router = useRouter();
  return (
    <KnitShell fabric={fabric} title={title} subtitle={subtitle} footer={footer}>
      {rows.map((row, index) => (
        <KnitRow key={row.title} title={row.title} sub={row.sub} last={index === rows.length - 1} onPress={() => router.push((row.href ?? notAvailable(row.title, origin)) as never)} />
      ))}
    </KnitShell>
  );
}
