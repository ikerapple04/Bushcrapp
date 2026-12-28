import type { TrackPoint } from "@/domain/types";
import { tileOf, type Tile } from "./tiles";

export type Pixels = { width: number; height: number; data: ArrayLike<number>; channels: number };
export const DEM_ZOOM = 12;

export const decodeTerrarium = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;

/** Calcula altitudes con el modelo del terreno. Devuelve null si falta alguna tesela: nada de desniveles a medias. */
export async function fillElevations(track: TrackPoint[], getTile: (t: Tile) => Promise<Pixels | null>): Promise<TrackPoint[] | null> {
  const n = 2 ** DEM_ZOOM;
  const cache = new Map<string, Promise<Pixels | null>>();
  const out: TrackPoint[] = [];
  for (const p of track) {
    if (p.ele !== null) {
      out.push(p);
      continue;
    }
    const t = tileOf(p.lng, p.lat, DEM_ZOOM);
    const key = `${t.x}/${t.y}`;
    if (!cache.has(key)) cache.set(key, getTile(t));
    const px = await cache.get(key)!;
    if (!px) return null;
    const fx = (((p.lng + 180) / 360) * n - t.x) * px.width - 0.5;
    const fy = (((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) / 2) * n - t.y) * px.height - 0.5;
    const at = (x: number, y: number) => {
      const cx = Math.max(0, Math.min(px.width - 1, x));
      const cy = Math.max(0, Math.min(px.height - 1, y));
      const i = (cy * px.width + cx) * px.channels;
      return decodeTerrarium(px.data[i], px.data[i + 1], px.data[i + 2]);
    };
    const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
    const [ax, ay] = [fx - x0, fy - y0];
    const ele =
      at(x0, y0) * (1 - ax) * (1 - ay) + at(x0 + 1, y0) * ax * (1 - ay) + at(x0, y0 + 1) * (1 - ax) * ay + at(x0 + 1, y0 + 1) * ax * ay;
    out.push({ ...p, ele: Math.round(ele * 10) / 10 });
  }
  return out;
}
