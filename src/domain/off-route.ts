export type OffRouteState = { consecutive: number; alerted: boolean };
export const initialOffRoute: OffRouteState = { consecutive: 0, alerted: false };

export const OFF_ROUTE_M = 50;
export const BACK_ON_ROUTE_M = 30;
export const MAX_ACCURACY_M = 50;
const FIXES_TO_ALERT = 3;

export function updateOffRoute(
  state: OffRouteState,
  fix: { distanceM: number; accuracyM: number | null },
): { state: OffRouteState; alert: boolean } {
  if (fix.accuracyM === null || fix.accuracyM > MAX_ACCURACY_M) return { state, alert: false };
  if (fix.distanceM < BACK_ON_ROUTE_M) return { state: initialOffRoute, alert: false };
  if (fix.distanceM <= OFF_ROUTE_M) return { state: { ...state, consecutive: 0 }, alert: false };
  const consecutive = state.consecutive + 1;
  const alert = !state.alerted && consecutive >= FIXES_TO_ALERT;
  return { state: { consecutive, alerted: state.alerted || alert }, alert };
}
