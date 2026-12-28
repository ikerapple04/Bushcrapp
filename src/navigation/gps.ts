import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import type { Fix } from "./session";

/** GPS que sigue con la pantalla apagada, en iPhone. Android usa `gps.android.ts`. */
const TASK = "seguir-ruta";
let receive: (fixes: Fix[]) => Promise<void> = async () => {};
export const setReceiver = (receiver: typeof receive) => void (receive = receiver);

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  await receive(
    data.locations.map((l) => ({
      position: [l.coords.longitude, l.coords.latitude],
      accuracyM: l.coords.accuracy,
      at: l.timestamp,
    })),
  );
});

export const isRunning = () => Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);

export async function start(): Promise<void> {
  if (await isRunning()) return;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.ActivityType.Fitness,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  });
}

export async function stop(): Promise<void> {
  if (await isRunning()) await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
}
