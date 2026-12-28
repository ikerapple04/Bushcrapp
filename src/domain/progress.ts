import { cumulativeDistances, distanceM, nearestOnSegment, toLocalM } from "./geo";
import { cumulativeClimb } from "./route-stats";
import type { LngLat, Poi, TrackPoint } from "./types";

export type RouteIndex = { track: TrackPoint[]; cum: number[]; up: number[] | null };
export type PoiAlong = { poi: Poi; alongM: number; offM: number };
/** Lo que hay que recordar entre una posición y la siguiente. */
export type ProgressMemory = { alongM: number; anchor: LngLat };
export type Progress = {
  alongM: number;
  remainingM: number;
  remainingAscentM: number | null;
  distanceToTrackM: number;
  /** Punto de la ruta más cercano a la posición. */
  nearest: LngLat;
  nextHut: { poi: Poi; distanceM: number; ascentM: number | null } | null;
  memory: ProgressMemory;
};

export function makeRouteIndex(track: TrackPoint[]): RouteIndex {
  return { track, cum: cumulativeDistances(track), up: cumulativeClimb(track)?.up ?? null };
}

type Candidate = { i: number; t: number; distM: number; alongM: number; dir: [number, number] };

/** Pasos de la ruta cerca de la posición: uno por cada vez que el camino pasa por aquí. */
function candidates({ track, cum }: RouteIndex, pos: LngLat): Candidate[] {
  const local = track.map((p) => toLocalM(pos, [p.lng, p.lat]));
  const segs: Candidate[] = [];
  let min = Infinity;
  for (let i = 0; i < local.length - 1; i++) {
    const [a, b] = [local[i], local[i + 1]];
    const { distM, t } = nearestOnSegment(a, b);
    min = Math.min(min, distM);
    segs.push({ i, t, distM, alongM: cum[i] + t * (cum[i + 1] - cum[i]), dir: [b[0] - a[0], b[1] - a[1]] });
  }
  const best: Candidate[] = [];
  let lastI = -2;
  for (const s of segs) {
    if (s.distM > min + 25) continue;
    if (s.i === lastI + 1 && !turnsBack(best.at(-1)!, s)) {
      if (s.distM < best.at(-1)!.distM) best[best.length - 1] = s;
    } else best.push(s);
    lastI = s.i;
  }
  return best;
}
const dot = (a: [number, number], b: [number, number]) => a[0] * b[0] + a[1] * b[1];
const turnsBack = (a: Candidate, b: Candidate) => dot(a.dir, b.dir) < 0;

/** Ir en sentido contrario al camino cuesta como 1 km: evita saltar de la ida a la vuelta, y quedarse en la ida. */
const WRONG_WAY_M = 1000;
const ANCHOR_M = 10;

export function computeProgress(index: RouteIndex, huts: PoiAlong[], position: LngLat, memory: ProgressMemory | null): Progress {
  const { track, cum, up } = index;
  const options = candidates(index, position);
  let chosen = options[0];
  if (memory) {
    const moved = toLocalM(memory.anchor, position);
    const heading = Math.hypot(...moved) >= ANCHOR_M * 0.8 ? moved : null;
    const cost = (c: Candidate) => Math.abs(c.alongM - memory.alongM) + (heading && dot(heading, c.dir) < 0 ? WRONG_WAY_M : 0);
    for (const c of options) if (cost(c) < cost(chosen)) chosen = c;
  }
  const { i, t, alongM } = chosen;
  const upAt = (m: number) => {
    let k = 0;
    while (k < cum.length - 2 && cum[k + 1] < m) k++;
    const span = cum[k + 1] - cum[k];
    return up![k] + (span ? Math.min(1, (m - cum[k]) / span) : 0) * (up![k + 1] - up![k]);
  };
  const upHere = up ? upAt(alongM) : 0;
  const next = huts.find((h) => h.alongM > alongM + 30);
  const anchor = memory && distanceM(memory.anchor, position) < ANCHOR_M * 0.8 ? memory.anchor : position;
  return {
    alongM,
    remainingM: cum.at(-1)! - alongM,
    remainingAscentM: up ? Math.max(0, up.at(-1)! - upHere) : null,
    distanceToTrackM: Math.min(...options.map((c) => c.distM)),
    nearest: [track[i].lng + t * (track[i + 1].lng - track[i].lng), track[i].lat + t * (track[i + 1].lat - track[i].lat)],
    nextHut: next ? { poi: next.poi, distanceM: next.alongM - alongM, ascentM: up ? Math.max(0, upAt(next.alongM) - upHere) : null } : null,
    memory: { alongM, anchor },
  };
}
