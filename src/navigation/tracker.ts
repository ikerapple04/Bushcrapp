import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { formatM } from "@/domain/format";
import { beginSession, endSession, getSessionView, handleFixes } from "./session";

const TASK = "seguir-ruta";
const CHANNEL = "desvio";

export type StartResult = "ok" | "sin-permiso" | "sin-precision" | "gps-apagado" | "error";

export const toFix = (l: Location.LocationObject) => ({
  position: [l.coords.longitude, l.coords.latitude] as [number, number],
  accuracyM: l.coords.accuracy,
  altitude: l.coords.altitude,
  at: l.timestamp,
});

async function alertOffRoute(distanceM: number) {
  await Notifications.scheduleNotificationAsync({
    content: { title: "Te has salido de la ruta", body: `Estás a ${formatM(distanceM)} del camino. Mira el mapa.`, sound: true, data: { url: "/navegar" } },
    trigger: { channelId: CHANNEL },
  }).catch(() => {});
}

// Se define al cargar la app, también cuando el sistema la despierta con la pantalla apagada.
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  await handleFixes(data.locations.map(toFix), alertOffRoute);
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

async function prepareAlerts() {
  if (process.env.EXPO_OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Aviso al salirte de la ruta",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 600, 250, 600, 250, 600],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted && current.canAskAgain) await Notifications.requestPermissionsAsync();
}

export const alertsAllowed = async () => (await Notifications.getPermissionsAsync()).granted;

async function startUpdates(): Promise<StartResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return "sin-permiso";
  if (permission.android && permission.android.accuracy !== "fine") return "sin-precision";
  if (!(await Location.hasServicesEnabledAsync())) return "gps-apagado";
  await prepareAlerts().catch(() => {});
  try {
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 4000,
      distanceInterval: 0,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Siguiendo tu ruta",
        notificationBody: "Te avisaremos si te sales del camino.",
        notificationColor: "#0F5C4D",
      },
    });
    return "ok";
  } catch {
    return "error";
  }
}

export async function startRoute(routeId: string): Promise<StartResult> {
  await stopTracking();
  // La sesión se crea antes para que la primera posición ya tenga dónde ir.
  if (!(await beginSession(routeId))) return "error";
  const result = await startUpdates().catch((): StartResult => "error");
  if (result !== "ok") await endSession();
  return result;
}

/** Vuelve a pedir el GPS si hay una ruta en curso y el sistema lo había parado. */
export async function resumeTracking(): Promise<StartResult> {
  if (!getSessionView()) return "error";
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) return "ok";
  return startUpdates().catch((): StartResult => "error");
}

export async function stopTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
  }
}
