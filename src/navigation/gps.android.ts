import { BackgroundSessionState, Location, LocationProfile, type PositionWatchHandle } from "expo-location/next";
import type { Fix } from "./session";

/**
 * GPS que sigue con la pantalla apagada, en Android.
 *
 * `startLocationUpdatesAsync` pasa cada posición por el planificador de tareas del sistema, que puede
 * retrasarla con la pantalla apagada. Aquí llega directamente, mantenida por un servicio con notificación.
 */
let receive: (fixes: Fix[]) => Promise<void> = async () => {};
export const setReceiver = (receiver: typeof receive) => void (receive = receiver);

let watcher: PositionWatchHandle | null = null;
const serviceState = () => Location.getBackgroundSessionStatus().state;

export const isRunning = async () => watcher !== null && serviceState() === BackgroundSessionState.PROMOTED;

export async function start(): Promise<void> {
  if (await isRunning()) return;
  watcher?.dispose();
  watcher = null;
  // El servicio anterior tarda un momento en cerrarse y mientras tanto no deja abrir otro.
  for (let i = 0; i < 20 && serviceState() === BackgroundSessionState.PENDING; i++) await new Promise((r) => setTimeout(r, 100));
  await Location.ensureBackgroundSessionStarted({
    notificationTitle: "Siguiendo tu ruta",
    notificationBody: "Te avisaremos si te sales del camino.",
    notificationColor: 0xff0f5c4d | 0,
  });
  try {
    watcher = Location.watchPosition({
      profile: LocationProfile.FITNESS,
      onPosition: (p) =>
        void receive([
          {
            position: [p.coordinates.longitude, p.coordinates.latitude],
            accuracyM: p.horizontalAccuracy,
            at: p.timestamp,
          },
        ]),
    });
  } catch (error) {
    await stop();
    throw error;
  }
}

export async function stop(): Promise<void> {
  watcher?.dispose();
  watcher = null;
  await Location.stopBackgroundSession().catch(() => {});
}
