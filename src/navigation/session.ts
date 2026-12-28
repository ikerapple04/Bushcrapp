import type { PoiAlong } from "@/domain/progress";
import { computeProgress, makeRouteIndex, type Progress, type ProgressMemory, type RouteIndex } from "@/domain/progress";
import { initialOffRoute, MAX_ACCURACY_M, updateOffRoute, type OffRouteState } from "@/domain/off-route";
import { poisAlong } from "@/domain/route-pois";
import type { LngLat } from "@/domain/types";
import { boundsOf } from "@/domain/geo";
import { getPois } from "@/storage/pois";
import { getRoute } from "@/storage/routes";
import { getSetting, setSetting } from "@/storage/settings";

export type Fix = { position: LngLat; accuracyM: number | null; at: number; altitude: number | null };

/** Lo que se guarda en disco para seguir si el sistema cierra la app. */
type Saved = { routeId: string; startedAt: number; memory: ProgressMemory | null; offRoute: OffRouteState; fix: Fix | null };

export type SessionView = {
  routeId: string;
  startedAt: number;
  fix: Fix | null;
  /** null hasta tener una posición fiable. */
  progress: Progress | null;
  offRoute: boolean;
};

type Live = { saved: Saved; index: RouteIndex; huts: PoiAlong[]; progress: Progress | null };

let live: Live | null = null;
let view: SessionView | null = null;
const listeners = new Set<() => void>();

function publish() {
  view = live && {
    routeId: live.saved.routeId,
    startedAt: live.saved.startedAt,
    fix: live.saved.fix,
    progress: live.progress,
    offRoute: live.saved.offRoute.alerted,
  };
  listeners.forEach((l) => l());
}
export const getSessionView = () => view;
export function onSessionChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function load(saved: Saved): Promise<Live | null> {
  const route = await getRoute(saved.routeId);
  if (!route) return null;
  const pois = await getPois(boundsOf(route.track, 1000));
  const index = makeRouteIndex(route.track);
  const huts = poisAlong(route.track, pois.filter((p) => p.kind === "refugio"));
  const progress = saved.fix && saved.memory ? computeProgress(index, huts, saved.fix.position, saved.memory) : null;
  return { saved, index, huts, progress };
}

// Todo lo que cambia la sesión pasa por la misma cola: una posición tardía no puede reabrir una ruta terminada.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

async function restore(): Promise<void> {
  if (live) return;
  const saved = (await getSetting("session")) as Saved | null;
  if (!saved) return;
  live = await load(saved);
  if (!live) await setSetting("session", null);
  publish();
}

/** Recupera la sesión si la app se cerró a mitad de ruta. */
export const restoreSession = () => enqueue(async () => (await restore(), view));

export const beginSession = (routeId: string): Promise<boolean> =>
  enqueue(async () => {
    const loaded = await load({ routeId, startedAt: Date.now(), memory: null, offRoute: initialOffRoute, fix: null });
    if (!loaded) return false;
    live = loaded;
    await setSetting("session", live.saved);
    publish();
    return true;
  });

export const endSession = (): Promise<void> =>
  enqueue(async () => {
    live = null;
    await setSetting("session", null);
    publish();
  });

/** Procesa posiciones nuevas, en orden. `onAlert` se llama al salirse del camino. */
export function handleFixes(fixes: Fix[], onAlert: (distanceM: number) => Promise<void> | void): Promise<void> {
  return enqueue(async () => {
    await restore();
    if (!live) return;
    for (const fix of [...fixes].sort((a, b) => a.at - b.at)) {
      const { saved } = live;
      if (saved.fix && fix.at <= saved.fix.at) continue;
      // Con mala precisión se muestra la posición, pero no se mueve el progreso ni se avisa.
      if (fix.accuracyM === null || fix.accuracyM > MAX_ACCURACY_M) {
        live.saved = { ...saved, fix };
        continue;
      }
      const progress = computeProgress(live.index, live.huts, fix.position, saved.memory);
      const { state, alert } = updateOffRoute(saved.offRoute, { distanceM: progress.distanceToTrackM, accuracyM: fix.accuracyM });
      live.progress = progress;
      live.saved = { ...saved, fix, memory: progress.memory, offRoute: state };
      if (alert) await onAlert(progress.distanceToTrackM);
    }
    publish();
    await setSetting("session", live.saved);
  });
}

/** Solo para pruebas: olvida la memoria, como si el sistema hubiera cerrado la app. */
export function forgetForTests() {
  live = null;
  view = null;
}
