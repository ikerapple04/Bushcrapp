import { ask } from "@/components/ask";
import { cumulativeDistances } from "@/domain/geo";
import type { LngLat } from "@/domain/types";
import { getRoute } from "@/storage/routes";
import type { StartResult } from "./tracker";
import { beginSession, endSession, getSessionView, handleFixes } from "./session";
import { allowSound, beep } from "./web-beep";

/** En la web se sigue la ruta con la página abierta. En un ordenador, sin GPS, también se puede simular el recorrido. */
let stopUpdates: (() => void) | null = null;
const SIMULATED = "recorrido-simulado";

export const alertsAllowed = async () => true;

const followDevice = () =>
  new Promise<StartResult>((resolve) => {
    const id = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        resolve("ok");
        void handleFixes([{ position: [coords.longitude, coords.latitude], accuracyM: coords.accuracy, at: timestamp }], beep);
      },
      // Sin señal todavía no es un fallo: se empieza y la pantalla avisa de que está buscando el GPS.
      (e) => resolve(e.code === e.PERMISSION_DENIED ? "sin-permiso" : "ok"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
    stopUpdates = () => navigator.geolocation.clearWatch(id);
  });

const TICK_MS = 500;
const TICKS = 240;

/** Recorre la ruta en dos minutos y se sale del camino a mitad, para ver el aviso. */
async function simulate(routeId: string): Promise<StartResult> {
  const route = await getRoute(routeId);
  if (!route) return "error";
  const { track } = route;
  const along = cumulativeDistances(track);
  const total = along[along.length - 1];
  let done = getSessionView()?.progress?.alongM ?? 0;
  const step = () => {
    const i = Math.max(1, along.findIndex((d) => d >= done));
    const [a, b] = [track[i - 1], track[i]];
    const f = along[i] > along[i - 1] ? Math.min(1, (done - along[i - 1]) / (along[i] - along[i - 1])) : 0;
    const astray = done > total * 0.45 && done < total * 0.52 ? 0.002 : 0;
    const position: LngLat = [a.lng + (b.lng - a.lng) * f + astray, a.lat + (b.lat - a.lat) * f];
    void handleFixes([{ position, accuracyM: 5, at: Date.now() }], beep);
    done = Math.min(total, done + total / TICKS);
  };
  step();
  const timer = setInterval(step, TICK_MS);
  stopUpdates = () => clearInterval(timer);
  return "ok";
}

export async function startRoute(routeId: string): Promise<StartResult> {
  allowSound();
  await stopTracking();
  const onComputer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const simulated = onComputer && await ask(
    "¿Simular el recorrido?",
    "Aceptar: verás avanzar tu posición por la ruta en dos minutos, con un desvío a mitad para probar el aviso.\n\nCancelar: usa la ubicación real de este equipo.",
    "Simular",
  );
  if (!(await beginSession(routeId))) return "error";
  if (simulated) sessionStorage.setItem(SIMULATED, "1");
  const result = simulated ? await simulate(routeId) : await followDevice();
  if (result !== "ok") {
    await stopTracking();
    await endSession();
  }
  return result;
}
export async function resumeTracking(): Promise<StartResult> {
  const session = getSessionView();
  if (!session) return "error";
  if (stopUpdates) return "ok";
  return sessionStorage.getItem(SIMULATED) ? simulate(session.routeId) : followDevice();
}
export async function stopTracking(): Promise<void> {
  stopUpdates?.();
  stopUpdates = null;
  sessionStorage.removeItem(SIMULATED);
}
