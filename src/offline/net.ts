import { decode, convertIndexedToRgb } from "fast-png";
import { fetch } from "expo/fetch";
import { DEM_TILES } from "@/map/style";
import type { Pixels } from "./elevation";
import type { Tile } from "./tiles";

/** Descarga binaria con límite de tiempo. null si el servidor dice que ahí no hay nada. */
export async function getBytes(url: string, signal?: AbortSignal, timeoutMs = 30000): Promise<Uint8Array | null> {
  const abort = new AbortController();
  const cancel = () => abort.abort();
  const timer = setTimeout(cancel, timeoutMs);
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  try {
    const res = await fetch(url, { signal: abort.signal });
    if (res.status === 404 || res.status === 204) return null;
    if (!res.ok) throw new Error(`Error ${res.status} al descargar el mapa`);
    return new Uint8Array(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export const tileUrl = (template: string, t: Tile) =>
  template.replace("{z}", String(t.z)).replace("{x}", String(t.x)).replace("{y}", String(t.y));

export function decodeDem(bytes: Uint8Array): Pixels {
  const png = decode(bytes);
  if (png.palette) return { width: png.width, height: png.height, data: convertIndexedToRgb(png), channels: png.palette[0].length };
  return { width: png.width, height: png.height, data: png.data, channels: png.channels };
}

export async function onlineDem(t: Tile): Promise<Pixels | null> {
  const bytes = await getBytes(tileUrl(DEM_TILES, t));
  return bytes && decodeDem(bytes);
}
