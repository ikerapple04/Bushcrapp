import { distanceM } from "@/domain/geo";
import type { TrackPoint } from "@/domain/types";

export type Tile = { z: number; x: number; y: number };

export function tileOf(lng: number, lat: number, z: number): Tile {
  const n = 2 ** z;
  const rad = (lat * Math.PI) / 180;
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  return { z, x: clamp(((lng + 180) / 360) * n), y: clamp(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n) };
}

/** MBTiles numera las filas de sur a norte. */
export const tmsRow = ({ z, y }: Tile) => 2 ** z - 1 - y;

const M_PER_DEG = 111195;
/** El margen crece al alejar el zoom, para tener contexto alrededor. */
const marginM = (z: number) => (z >= 13 ? 1000 : z >= 11 ? 3000 : 8000);
const STEP_M = 400;

export function corridorTiles(track: TrackPoint[], minZoom: number, maxZoom: number): Tile[] {
  const samples: { lng: number; lat: number }[] = [];
  track.forEach((p, i) => {
    const prev = track[i - 1];
    if (prev) {
      const steps = Math.ceil(distanceM([prev.lng, prev.lat], [p.lng, p.lat]) / STEP_M);
      for (let k = 1; k < steps; k++) {
        samples.push({ lng: prev.lng + ((p.lng - prev.lng) * k) / steps, lat: prev.lat + ((p.lat - prev.lat) * k) / steps });
      }
    }
    // Un GPX trae un punto cada pocos metros; para elegir teselas basta uno cada 100 m.
    const last = samples.at(-1);
    if (!last || i === track.length - 1 || distanceM([last.lng, last.lat], [p.lng, p.lat]) >= 100) samples.push(p);
  });
  const tiles = new Map<string, Tile>();
  for (let z = minZoom; z <= maxZoom; z++) {
    const dLat = marginM(z) / M_PER_DEG;
    for (const p of samples) {
      const dLng = dLat / Math.cos((p.lat * Math.PI) / 180);
      const nw = tileOf(p.lng - dLng, p.lat + dLat, z);
      const se = tileOf(p.lng + dLng, p.lat - dLat, z);
      for (let x = nw.x; x <= se.x; x++) for (let y = nw.y; y <= se.y; y++) tiles.set(`${z}/${x}/${y}`, { z, x, y });
    }
  }
  return [...tiles.values()];
}
