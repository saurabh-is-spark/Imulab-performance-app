import { useRouter } from "expo-router";
import { KnitButton, KnitRow } from "./KnitParts";
import { KnitShell } from "./KnitShell";
import { notAvailable } from "./routes";
import type { Layer } from "./tokens";

/** A layer's first screen until its own designed hub is built. */
export function KnitLayer({ layer }: { layer: Layer }) {
  const router = useRouter();
  const open = (title: string, href?: string) => router.push((href ?? notAvailable(title, layer.id)) as never);
  const primary = layer.rows.find(row => row.href);

  return (
    <KnitShell
      fabric={layer}
      title={layer.title}
      subtitle={layer.summary}
      back={{ label: "Home", href: "/" }}
      footer={<KnitButton label={layer.cta} onPress={() => open(layer.cta, primary?.href)} />}
    >
      {layer.rows.map((row, index) => (
        <KnitRow
          key={row.title}
          title={row.title}
          sub={row.sub}
          status={row.href ? undefined : "Not available yet"}
          last={index === layer.rows.length - 1}
          onPress={() => open(row.title, row.href)}
        />
      ))}
    </KnitShell>
  );
}
