import { isLayerId, layers, type LayerId } from "./tokens";

const places = {
  plan: { label: "Plan", href: "/performance-plan" },
  community: { label: "Community", href: "/community" },
  you: { label: "You", href: "/you" },
  settings: { label: "Settings", href: "/settings" },
} as const;

/** Where a "Not available yet" page was opened from, so its back button returns there. */
export type Origin = LayerId | keyof typeof places;

/** The page for anything designed but not built. It says so plainly and leads back. */
export const notAvailable = (title: string, from?: Origin) => ({ pathname: "/not-available", params: { title, ...(from ? { from } : {}) } }) as const;

export function placeOf(from: unknown): { label: string; href: string } {
  if (isLayerId(from)) return { label: layers[from].name, href: `/layer/${from}` };
  if (typeof from === "string" && Object.hasOwn(places, from)) return places[from as keyof typeof places];
  return { label: "Home", href: "/" };
}
