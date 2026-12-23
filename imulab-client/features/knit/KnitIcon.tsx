import Svg, { Path } from "react-native-svg";

/** Icon outlines traced from the design source, on a 24 by 27 grid. */
const paths = {
  blood: "M12 0C8 7 3 11 3 16C3 27 21 27 21 16C21 11 16 7 12 0M7 15C6 20 11 22 12 22",
  recovery: "M17 1C-5 2 -4 26 17 25C23 24 25 20 26 17C13 21 7 7 17 1",
  training: "M0 14L7 14L10 3L15 26L18 14L25 14",
  nutrition: "M2 24C0 5 15 1 25 1C26 18 15 27 4 21M0 29L19 8",
  mind: "M12 2C8 -2 2 2 4 6C-2 7 -1 14 3 15C-1 20 3 26 8 23C9 27 12 25 12 23L12 2M14 2C18 -2 24 2 22 6C28 7 27 14 23 15C27 20 23 26 18 23C17 27 14 25 14 23L14 2M4 6L8 9M3 15L8 14M22 6L18 9M23 15L18 14",
} as const;

export type KnitIconName = keyof typeof paths;

export function KnitIcon({ name, size = 22, color }: { name: KnitIconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="-2 -2 30 32">
      <Path d={paths[name]} stroke={color} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
