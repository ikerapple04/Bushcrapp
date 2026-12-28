import type { Bounds, LngLat } from "@/domain/types";
import { requestJson, userAgent } from "./http";

export type Place = { id: string; name: string; detail: string; center: LngLat; bounds: Bounds | null };

const NAME = "OpenStreetMap";
/** Un pueblo se ve bien encuadrado; una cima o un refugio es un punto y hay que acercarse. */
const MIN_SPAN = 0.01;

export function parsePlaces(json: unknown): Place[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((p): Place[] => {
    const center: LngLat = [Number(p?.lon), Number(p?.lat)];
    const full = typeof p?.display_name === "string" ? p.display_name : "";
    if (!center.every(Number.isFinite) || !full) return [];
    const [s, n, w, e] = (Array.isArray(p.boundingbox) ? p.boundingbox : []).map(Number);
    const wide = [s, n, w, e].every(Number.isFinite) && Math.max(n - s, e - w) >= MIN_SPAN;
    const name = p.name || full.split(",")[0];
    return [{
      id: `${p.osm_type}-${p.osm_id}`,
      name,
      detail: full.split(", ").filter((part: string) => part !== name).slice(0, 3).join(", "),
      center,
      bounds: wide ? [w, s, e, n] : null,
    }];
  });
}

/** Busca pueblos, cimas, valles… con Nominatim. Sus normas piden buscar solo cuando el usuario lo pide, no a cada letra. */
export async function searchPlaces(text: string): Promise<Place[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=es&q=${encodeURIComponent(text.trim())}`;
  return parsePlaces(await requestJson(NAME, url, { headers: { "User-Agent": userAgent() }, timeoutMs: 20000 }));
}
