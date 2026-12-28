import { cumulativeDistances } from "./geo";
import type { RouteStats, TrackPoint } from "./types";

/** Cambios menores que esto son ruido del GPS y no suman desnivel. */
const NOISE_M = 5;

/** Desnivel positivo y negativo acumulado en cada punto, o null si falta alguna altitud. */
export function cumulativeClimb(track: TrackPoint[]): { up: number[]; down: number[] } | null {
  if (track.length === 0 || track.some((p) => p.ele === null)) return null;
  const up: number[] = [];
  const down: number[] = [];
  let ref = track[0].ele!;
  let u = 0;
  let d = 0;
  for (const p of track) {
    const diff = p.ele! - ref;
    if (Math.abs(diff) >= NOISE_M) {
      if (diff > 0) u += diff;
      else d -= diff;
      ref = p.ele!;
    }
    up.push(u);
    down.push(d);
  }
  return { up, down };
}

export function climb(track: TrackPoint[]): { ascentM: number; descentM: number } | null {
  const c = cumulativeClimb(track);
  return c && { ascentM: Math.round(c.up.at(-1)!), descentM: Math.round(c.down.at(-1)!) };
}

/** Método MIDE: 4 km/h, 400 m/h subiendo, 600 m/h bajando; el mayor más la mitad del menor. */
export function mideMinutes(distanceM: number, ascentM: number, descentM: number): number {
  const flat = distanceM / 4000;
  const vertical = ascentM / 400 + descentM / 600;
  return Math.round((Math.max(flat, vertical) + Math.min(flat, vertical) / 2) * 60);
}

export function routeStats(track: TrackPoint[]): RouteStats {
  const distanceM = cumulativeDistances(track).at(-1) ?? 0;
  const c = climb(track);
  if (!c) return { distanceM, ascentM: null, descentM: null, minEle: null, maxEle: null, durationMin: null };
  let minEle = Infinity;
  let maxEle = -Infinity;
  for (const p of track) {
    minEle = Math.min(minEle, p.ele!);
    maxEle = Math.max(maxEle, p.ele!);
  }
  return { distanceM, ...c, minEle, maxEle, durationMin: mideMinutes(distanceM, c.ascentM, c.descentM) };
}
