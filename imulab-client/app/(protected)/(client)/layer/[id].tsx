import { Redirect, useLocalSearchParams } from "expo-router";
import { BiologyHub } from "../../../../features/knit/BiologyHub";
import { KnitLayer } from "../../../../features/knit/KnitLayer";
import { isLayerId, layers } from "../../../../features/knit/tokens";

export default function LayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!isLayerId(id)) return <Redirect href="/" />;
  return id === "biology" ? <BiologyHub /> : <KnitLayer key={id} layer={layers[id]} />;
}
