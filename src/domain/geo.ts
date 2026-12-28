import type { Bounds, LngLat, TrackPoint } from "./types";

const R = 6371008.8;
export const METERS_PER_DEGREE = (R * Math.PI) / 180;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function cumulativeDistances(track: TrackPoint[]): number[] {
  const out: number[] = [];
  let total = 0;
  track.forEach((p, i) => {
    if (i > 0) total += distanceM([track[i - 1].lng, track[i - 1].lat], [p.lng, p.lat]);
    out.push(total);
  });
  return out;
}

/** Metros este y norte de `p` respecto a `origin`. Válido para distancias cortas. */
export function toLocalM(origin: LngLat, p: LngLat): [number, number] {
  return [rad(p[0] - origin[0]) * R * Math.cos(rad(origin[1])), rad(p[1] - origin[1]) * R];
}

/** Punto del tramo a-b más cercano al origen (0,0): distancia y fracción recorrida. */
export function nearestOnSegment(a: [number, number], b: [number, number]): { distM: number; t: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / len2));
  return { distM: Math.hypot(a[0] + t * dx, a[1] + t * dy), t };
}

export function boundsOf(points: { lng: number; lat: number }[], marginM = 0): Bounds {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  const dLat = (marginM / R) * (180 / Math.PI);
  const dLng = dLat / Math.cos(rad((s + n) / 2));
  return [w - dLng, s - dLat, e + dLng, n + dLat];
}

const MERC = 20037508.342789244;
export function toMercator([lng, lat]: LngLat): [number, number] {
  return [(lng * MERC) / 180, (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * MERC];
}
export function fromMercator([x, y]: [number, number]): LngLat {
  return [(x / MERC) * 180, (Math.atan(Math.exp((y / MERC) * Math.PI)) * 360) / Math.PI - 90];
}

/** Reduce puntos sin separarse más de `toleranceM` del trazado original (Douglas-Peucker). */
export function simplify<T extends { lng: number; lat: number }>(points: T[], toleranceM: number): T[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    let worst = toleranceM;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const o: LngLat = [points[i].lng, points[i].lat];
      const { distM } = nearestOnSegment(toLocalM(o, [points[from].lng, points[from].lat]), toLocalM(o, [points[to].lng, points[to].lat]));
      if (distM > worst) [worst, at] = [distM, i];
    }
    if (at > 0) {
      keep[at] = 1;
      stack.push([from, at], [at, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
