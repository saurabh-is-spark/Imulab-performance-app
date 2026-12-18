import type { Role } from "./types";

export type RoleHomeRoute =
  | "/(protected)/(admin)"
  | "/(protected)/(partner)"
  | "/(protected)/(client)";

export function homeRouteForRole(role: Role): RoleHomeRoute {
  switch (role) {
    case "admin":
      return "/(protected)/(admin)";
    case "partner":
      return "/(protected)/(partner)";
    case "client":
    default:
      return "/(protected)/(client)";
  }
}
