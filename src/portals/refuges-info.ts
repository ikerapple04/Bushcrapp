import { distanceM } from "@/domain/geo";
import type { Bounds, Poi } from "@/domain/types";
import { requestJson, userAgent } from "./http";
import { safeUrl } from "./osm";

const NAME = "Refuges.info";
const GUARDED: Record<number, boolean> = { 7: false, 10: true };
const STATE: Record<string, string> = { fermeture: "Cerrado", detruit: "Destruido" };
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function parseRefuges(json: { features?: any[] }): Poi[] {
  const features = Array.isArray(json?.features) ? json.features : [];
  return features.flatMap((f): Poi[] => {
    const [lng, lat] = f?.geometry?.type === "Point" ? f.geometry.coordinates : [];
    if (typeof lng !== "number" || typeof lat !== "number") return [];
    const p = f.properties ?? {};
    const id = f.id ?? p.id;
    const places = Number(p.places?.valeur ?? p.places);
    const alt = Number(p.coord?.alt);
    const state = STATE[p.etat?.id] ?? str(p.etat?.valeur);
    return [{
      id: `refuges-${id}`,
      kind: "refugio",
      name: str(p.nom),
      lng,
      lat,
      ele: alt > 0 ? alt : null,
      source: { name: NAME, url: safeUrl(p.lien) ?? `https://www.refuges.info/point/${id}/`, date: str(p.date?.derniere_modif) },
      hut: {
        guarded: GUARDED[Number(p.type?.id)] ?? null,
        capacity: places > 0 ? places : null,
        phone: null,
        website: null,
        openingHours: null,
        notice: state,
        closed: state !== null,
      },
    }];
  });
}

const SAME_HUT_M = 150;

/** Une los refugios de ambos portales. Lo que falta en OpenStreetMap se completa con Refuges.info. */
export function mergeHuts(osm: Poi[], refuges: Poi[]): Poi[] {
  const out = osm.map((p) => ({ ...p }));
  for (const r of refuges) {
    let match: Poi | null = null;
    let best = SAME_HUT_M;
    for (const p of out) {
      if (p.kind !== "refugio" || p.source.name === NAME) continue;
      if (p.otherSources) continue;
      const d = distanceM([p.lng, p.lat], [r.lng, r.lat]);
      if (d <= best) [match, best] = [p, d];
    }
    if (!match) {
      out.push(r);
      continue;
    }
    match.name ??= r.name;
    match.ele ??= r.ele;
    const [a, b] = [match.hut!, r.hut!];
    match.hut = {
      guarded: a.guarded ?? b.guarded,
      capacity: a.capacity ?? b.capacity,
      phone: a.phone,
      website: a.website,
      openingHours: a.openingHours,
      notice: a.notice ?? b.notice,
      closed: a.closed || b.closed,
    };
    match.otherSources = [r.source];
  }
  return out;
}

export async function hutsInBounds([w, s, e, n]: Bounds): Promise<Poi[]> {
  const bbox = [w, s, e, n].map((v) => v.toFixed(5)).join(",");
  const url = `https://www.refuges.info/api/bbox?bbox=${bbox}&type_points=cabane,refuge,gite&nb_points=all&detail=complet&format=geojson&format_texte=texte`;
  return parseRefuges(await requestJson(NAME, url, { headers: { "User-Agent": userAgent() } }));
}
