export const GARMIN_UNAVAILABLE_REASON =
  "Garmin is unavailable. Partner approval, secure account authorization, and verified data sync are not yet established.";

export function rejectGarminOperation({ res, sendError }) {
  sendError(res, 503, GARMIN_UNAVAILABLE_REASON);
}
