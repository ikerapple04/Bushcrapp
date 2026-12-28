import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { formatM } from "@/domain/format";
import { isRunning, setReceiver, start, stop } from "./gps";
import { beginSession, endSession, getSessionView, handleFixes } from "./session";

const CHANNEL = "desvio";

export type StartResult = "ok" | "sin-permiso" | "sin-precision" | "gps-apagado" | "error" | "cancelada";

async function alertOffRoute(distanceM: number) {
  await Notifications.scheduleNotificationAsync({
    content: { title: "Te has salido de la ruta", body: `Estás a ${formatM(distanceM)} del camino. Mira el mapa.`, sound: true, data: { url: "/navegar" } },
    trigger: { channelId: CHANNEL },
  }).catch(() => {});
}

// Al cargar la app: en iPhone el sistema puede despertarla con la pantalla apagada.
setReceiver((fixes) => handleFixes(fixes, alertOffRoute));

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
  if (permission.ios?.accuracy === "reduced" || (permission.android && permission.android.accuracy !== "fine")) return "sin-precision";
  if (!(await Location.hasServicesEnabledAsync())) return "gps-apagado";
  await prepareAlerts().catch(() => {});
  try {
    await start();
    return "ok";
  } catch {
    return "error";
  }
}

export async function startRoute(routeId: string): Promise<StartResult> {
  // La sesión se crea antes para que la primera posición ya tenga dónde ir.
  if (!(await beginSession(routeId))) return "error";
  const result = await startUpdates().catch((): StartResult => "error");
  if (result !== "ok") {
    await stop();
    await endSession();
  }
  return result;
}

/** Vuelve a pedir el GPS si hay una ruta en curso y el sistema lo había parado. */
export async function resumeTracking(): Promise<StartResult> {
  if (!getSessionView()) return "error";
  if (await isRunning()) return "ok";
  return startUpdates().catch((): StartResult => "error");
}

export const stopTracking = stop;
