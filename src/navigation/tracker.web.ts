import type { StartResult } from "./tracker";
import { beginSession, endSession, getSessionView, handleFixes } from "./session";

let watch: number | null = null;

export const alertsAllowed = async () => true;

const startUpdates = () =>
  new Promise<StartResult>((resolve) => {
    watch = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        resolve("ok");
        void handleFixes([{ position: [coords.longitude, coords.latitude], accuracyM: coords.accuracy, altitude: coords.altitude, at: timestamp }], () => {});
      },
      () => resolve("sin-permiso"),
      { enableHighAccuracy: true },
    );
  });

export async function startRoute(routeId: string): Promise<StartResult> {
  await stopTracking();
  if (!(await beginSession(routeId))) return "error";
  const result = await startUpdates();
  if (result !== "ok") await endSession();
  return result;
}
export const resumeTracking = async (): Promise<StartResult> => (!getSessionView() ? "error" : watch !== null ? "ok" : startUpdates());
export async function stopTracking(): Promise<void> {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
}
