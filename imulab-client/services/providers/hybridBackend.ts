import type { BackendContract } from "../contracts";
import { createHttpBackend } from "./httpBackend";
import { createMockBackend } from "./mockBackend";

export function createHybridBackend(garminBaseUrl: string): BackendContract {
  const mock = createMockBackend();
  const garmin = createHttpBackend(garminBaseUrl);

  async function withFallback<T>(
    actionName: string,
    httpCall: () => Promise<T>,
    fallback: () => Promise<T>
  ): Promise<T> {
    try {
      return await httpCall();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `[IMULAB] Hybrid backend fallback for ${actionName}: ${message}`
      );
      return fallback();
    }
  }

  return {
    ...mock,
    getWearableProviders() {
      return garmin.getWearableProviders();
    },
    getWearableProviderFlags() {
      return garmin.getWearableProviderFlags();
    },
    getWearableInsightForClient(clientId) {
      return garmin.getWearableInsightForClient(clientId);
    },
    getWearableAdminSnapshots() {
      return garmin.getWearableAdminSnapshots();
    },
    connectWearableProviderForClient(clientId, provider, externalUserId) {
      return provider === "garmin"
        ? garmin.connectWearableProviderForClient(clientId, provider, externalUserId)
        : mock.connectWearableProviderForClient(clientId, provider, externalUserId);
    },
    disconnectWearableProviderForClient(clientId, provider) {
      return provider === "garmin"
        ? garmin.disconnectWearableProviderForClient(clientId, provider)
        : mock.disconnectWearableProviderForClient(clientId, provider);
    },
    beginWearableCloudConnection(clientId, provider, redirectUri) {
      return garmin.beginWearableCloudConnection(clientId, provider, redirectUri);
    },
    completeWearableCloudConnection(clientId, provider, input) {
      return garmin.completeWearableCloudConnection(clientId, provider, input);
    },
    getWearableSyncStatusesForClient(clientId) {
      return garmin.getWearableSyncStatusesForClient(clientId);
    },
    getClientAiSummary(clientId, payload) {
      return withFallback(
        "getClientAiSummary",
        () => garmin.getClientAiSummary(clientId, payload),
        () => mock.getClientAiSummary(clientId, payload)
      );
    },
    getClientAiRecommendations(clientId, payload) {
      return withFallback(
        "getClientAiRecommendations",
        () => garmin.getClientAiRecommendations(clientId, payload),
        () => mock.getClientAiRecommendations(clientId, payload)
      );
    },
    getClientAiQaAnswer(clientId, payload) {
      return withFallback(
        "getClientAiQaAnswer",
        () => garmin.getClientAiQaAnswer(clientId, payload),
        () => mock.getClientAiQaAnswer(clientId, payload)
      );
    },

    // Commerce: many Garmin-phase backends omit these routes, fall back to mock for dev/TestFlight.
    purchaseCarePlanProducts(carePlanId, clientId, mode) {
      return withFallback(
        "purchaseCarePlanProducts",
        () => garmin.purchaseCarePlanProducts(carePlanId, clientId, mode),
        () => mock.purchaseCarePlanProducts(carePlanId, clientId, mode)
      );
    },
    getProductOrdersForClient(clientId) {
      return withFallback(
        "getProductOrdersForClient",
        () => garmin.getProductOrdersForClient(clientId),
        () => mock.getProductOrdersForClient(clientId)
      );
    },
    getProductOrdersForPartnerClient(partnerId, clientId) {
      return withFallback(
        "getProductOrdersForPartnerClient",
        () => garmin.getProductOrdersForPartnerClient(partnerId, clientId),
        () => mock.getProductOrdersForPartnerClient(partnerId, clientId)
      );
    },
  };
}
