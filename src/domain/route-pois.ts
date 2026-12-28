import { cumulativeDistances, nearestOnSegment, toLocalM } from "./geo";
import type { PoiAlong } from "./progress";
import type { Poi, TrackPoint } from "./types";

export const NEAR_ROUTE_M = 500;

/**
 * Puntos junto al camino, por orden de paso. Si la ruta pasa dos veces, separadas más de 1 km, salen las dos.
 */
export function poisAlong(track: TrackPoint[], pois: Poi[], maxM = NEAR_ROUTE_M): PoiAlong[] {
  const cum = cumulativeDistances(track);
  const out: PoiAlong[] = [];
  for (const poi of pois) {
    let current: PoiAlong | null = null;
    let lastNear = -Infinity;
    for (let i = 0; i < track.length - 1; i++) {
      const origin: [number, number] = [poi.lng, poi.lat];
      const { distM, t } = nearestOnSegment(
        toLocalM(origin, [track[i].lng, track[i].lat]),
        toLocalM(origin, [track[i + 1].lng, track[i + 1].lat]),
      );
      if (distM > maxM) continue;
      const alongM = cum[i] + t * (cum[i + 1] - cum[i]);
      if (current && alongM - lastNear > 1000) {
        out.push(current);
        current = null;
      }
      if (!current || distM < current.offM) current = { poi, alongM, offM: distM };
      lastNear = alongM;
    }
    if (current) out.push(current);
  }
  return out.sort((a, b) => a.alongM - b.alongM);
}
