import { useLocalSearchParams } from "expo-router";
import { NotAvailable } from "../../../features/knit/NotAvailable";

export default function NotAvailableScreen() {
  const { title, from } = useLocalSearchParams<{ title?: string; from?: string }>();
  return <NotAvailable title={title || "Coming later"} from={from} />;
}
