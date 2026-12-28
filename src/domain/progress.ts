import { cumulativeDistances, distanceM, METERS_PER_DEGREE, toLocalM } from "./geo";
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
  // Se calcula con cada posición del GPS: solo se crean objetos para los tramos cercanos.
  const kx = METERS_PER_DEGREE * Math.cos((pos[1] * Math.PI) / 180);
  const ky = METERS_PER_DEGREE;
  const n = track.length - 1;
  const dist = new Float64Array(n);
  const frac = new Float64Array(n);
  let min = Infinity;
  let bx = (track[0].lng - pos[0]) * kx;
  let by = (track[0].lat - pos[1]) * ky;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = [bx, by];
    bx = (track[i + 1].lng - pos[0]) * kx;
    by = (track[i + 1].lat - pos[1]) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    frac[i] = t;
    dist[i] = Math.hypot(ax + t * dx, ay + t * dy);
    if (dist[i] < min) min = dist[i];
  }
  const best: Candidate[] = [];
  let lastI = -2;
  for (let i = 0; i < n; i++) {
    if (dist[i] > min + 25) continue;
    const s: Candidate = {
      i,
      t: frac[i],
      distM: dist[i],
      alongM: cum[i] + frac[i] * (cum[i + 1] - cum[i]),
      dir: [(track[i + 1].lng - track[i].lng) * kx, (track[i + 1].lat - track[i].lat) * ky],
    };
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
