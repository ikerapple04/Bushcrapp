import { choose } from "@/components/ask.web";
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

const PRECISE = { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 };
const QUIET_MS = 15000;

const followDevice = () =>
  new Promise<StartResult>((resolve) => {
    let watch: number | undefined;
    let last = 0;
    const got = ({ coords, timestamp }: GeolocationPosition) => {
      last = Date.now();
      resolve("ok");
      void handleFixes([{ position: [coords.longitude, coords.latitude], accuracyM: coords.accuracy, at: timestamp }], beep);
    };
    // Sin señal todavía no es un fallo: se empieza y la pantalla avisa de que está buscando el GPS.
    const failed = (e: GeolocationPositionError) => resolve(e.code === e.PERMISSION_DENIED ? "sin-permiso" : "ok");
    const start = () => {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      watch = navigator.geolocation.watchPosition(got, failed, PRECISE);
    };
    // Al volver de otra app o de la pantalla apagada, el navegador puede haber dejado de enviar posiciones.
    const back = () => {
      if (document.visibilityState === "visible") start();
    };
    // Si estás quieto, algunos navegadores callan: se pregunta, para no decir que se ha perdido el GPS.
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - last > QUIET_MS) navigator.geolocation.getCurrentPosition(got, failed, PRECISE);
    }, QUIET_MS);
    document.addEventListener("visibilitychange", back);
    stopUpdates = () => {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
    start();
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
  const onComputer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const choice = onComputer
    ? await choose("¿Cómo quieres seguirla?", "Un ordenador no suele tener GPS. Puedes ver un recorrido simulado de dos minutos, con un desvío a mitad para probar el aviso.", ["Simular el recorrido", "Usar mi ubicación real"])
    : 1;
  if (choice === null) return "cancelada";
  const simulated = choice === 0;
  // La ruta que hubiera en marcha solo se para cuando ya se ha decidido.
  await stopTracking();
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
