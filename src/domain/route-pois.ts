import { cumulativeDistances, METERS_PER_DEGREE } from "./geo";
import type { PoiAlong } from "./progress";
import type { Poi, TrackPoint } from "./types";

export const NEAR_ROUTE_M = 500;
/** La ruta se divide en bloques: si un punto queda lejos de un bloque entero, no se miran sus tramos. */
const BLOCK = 64;

/**
 * Puntos junto al camino, por orden de paso. Si la ruta pasa dos veces, separadas más de 1 km, salen las dos.
 */
export function poisAlong(track: TrackPoint[], pois: Poi[], maxM = NEAR_ROUTE_M): PoiAlong[] {
  const cum = cumulativeDistances(track);
  const segments = track.length - 1;
  const blocks: { from: number; to: number; w: number; e: number; s: number; n: number }[] = [];
  for (let from = 0; from < segments; from += BLOCK) {
    const to = Math.min(segments, from + BLOCK);
    let [w, e, s, n] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = from; i <= to; i++) {
      const { lng, lat } = track[i];
      if (lng < w) w = lng;
      if (lng > e) e = lng;
      if (lat < s) s = lat;
      if (lat > n) n = lat;
    }
    blocks.push({ from, to, w, e, s, n });
  }

  const out: PoiAlong[] = [];
  for (const poi of pois) {
    let current: PoiAlong | null = null;
    let lastNear = -Infinity;
    // Metros por grado alrededor de este punto. La cuenta va desplegada porque se repite muchas veces.
    const kx = METERS_PER_DEGREE * Math.cos((poi.lat * Math.PI) / 180);
    const ky = METERS_PER_DEGREE;
    for (const b of blocks) {
      const outX = Math.max(b.w - poi.lng, poi.lng - b.e) * kx;
      const outY = Math.max(b.s - poi.lat, poi.lat - b.n) * ky;
      if (outX > maxM || outY > maxM) continue;
      for (let i = b.from; i < b.to; i++) {
        const ax = (track[i].lng - poi.lng) * kx;
        const ay = (track[i].lat - poi.lat) * ky;
        const dx = (track[i + 1].lng - poi.lng) * kx - ax;
        const dy = (track[i + 1].lat - poi.lat) * ky - ay;
        const len2 = dx * dx + dy * dy;
        const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
        const x = ax + t * dx;
        const y = ay + t * dy;
        const d2 = x * x + y * y;
        if (d2 > maxM * maxM) continue;
        const offM = Math.sqrt(d2);
        const alongM = cum[i] + t * (cum[i + 1] - cum[i]);
        if (current && alongM - lastNear > 1000) {
          out.push(current);
          current = null;
        }
        // En una ida y vuelta, el mismo sitio queda igual de cerca las dos veces: vale la primera.
        if (!current || offM < current.offM - 0.001) current = { poi, alongM, offM };
        lastNear = alongM;
      }
    }
    if (current) out.push(current);
  }
  return out.sort((a, b) => a.alongM - b.alongM);
}
