import { createCacheCleaner } from "../lib/cacheCleaner";
import { clearSavedPanelReports } from "../lib/panelPdf";
import { clearDeviceHealthCache } from "./deviceHealth";
import { clearCycleSyncCache } from "./nativeCycleSync";

/**
 * Caches removed when a server session ends. Each can be rebuilt from the device or the server.
 * Local-only stores with no server copy (nutrition log, allergy check, chat history) are keyed by user id
 * and are not deleted here; that product decision is recorded in the review package.
 */
export const clearRegenerableUserCaches = createCacheCleaner({
  deviceHealth: clearDeviceHealthCache,
  cycleSync: clearCycleSyncCache,
  savedReports: () => clearSavedPanelReports(),
});
