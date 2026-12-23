import { KnitMenu } from "../../../features/knit/KnitMenu";
import { neutral } from "../../../features/knit/tokens";

const rows = [
  { title: "Coaches", sub: "Not available yet" },
  { title: "Our athletes", sub: "Not available yet" },
  { title: "Community board", sub: "Not available yet" },
  { title: "Forum", sub: "Not available yet" },
  { title: "Performance centres", sub: "Not available yet" },
];

export default function CommunityScreen() {
  return <KnitMenu origin="community" fabric={neutral("Community")} title="Community." subtitle="Coaches, athletes, events and centres" rows={rows} />;
}
