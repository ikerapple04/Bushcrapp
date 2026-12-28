import { cumulativeDistances, distanceM, simplify } from "@/domain/geo";
import type { Bounds, LngLat, Poi, PoiKind, Route, RouteSummary, TrackPoint } from "@/domain/types";
import { PortalError, requestJson, userAgent } from "./http";

type OsmPoint = { lat: number; lon: number };
export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: OsmPoint;
  bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number };
  timestamp?: string;
  tags?: Record<string, string>;
  members?: { type: string; ref: number; role: string; geometry?: (OsmPoint | null)[] }[];
};

const NAME = "OpenStreetMap";
const plainNumber = (v: string | undefined, pattern: RegExp) => (v && pattern.test(v.trim()) ? Number(v.trim()) : null);
const yesNo = (v: string | undefined) => (v === "yes" ? true : v === "no" ? false : null);
export function safeUrl(v: string | null | undefined): string | null {
  const s = v?.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) ? `https://${s}` : null;
}

function kindOf(t: Record<string, string>): PoiKind | null {
  if (t.tourism === "alpine_hut" || t.tourism === "wilderness_hut" || t.shelter_type === "basic_hut") return "refugio";
  if (t.natural === "spring" || t.amenity === "drinking_water") return "agua";
  if (t.natural === "peak") return "cima";
  if (t.tourism === "viewpoint") return "mirador";
  return null;
}

function closedReason(t: Record<string, string>): string | null {
  if (t.ruins === "yes" || t.building === "ruins") return "En ruinas";
  if (t.disused === "yes" || t.abandoned === "yes") return "Fuera de uso";
  if (t.access === "private" || t.access === "no") return "Acceso privado";
  return null;
}

export function normalizePoi(el: OsmElement): Poi | null {
  const t = el.tags ?? {};
  const kind = kindOf(t);
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (!kind || lat === undefined || lng === undefined) return null;
  const poi: Poi = {
    id: `osm-${el.type}-${el.id}`,
    kind,
    name: t["name:es"] ?? t.name ?? null,
    lng,
    lat,
    ele: plainNumber(t.ele, /^-?\d+(\.\d+)?$/),
    source: { name: NAME, url: `https://www.openstreetmap.org/${el.type}/${el.id}`, date: el.timestamp ?? null },
  };
  if (kind === "refugio") {
    const notice = closedReason(t);
    poi.hut = {
      guarded: t.tourism === "alpine_hut",
      capacity: plainNumber(t.capacity ?? t["capacity:beds"] ?? t.beds, /^\d+$/),
      phone: t.phone ?? t["contact:phone"] ?? null,
      website: safeUrl(t.website ?? t["contact:website"] ?? t.url),
      openingHours: t.opening_hours ?? null,
      notice,
      closed: notice !== null,
    };
  }
  if (kind === "agua") poi.water = { drinkable: yesNo(t.drinking_water) ?? (t.amenity === "drinking_water" ? true : null) };
  return poi;
}

export function routeSummaries(elements: OsmElement[]): RouteSummary[] {
  return elements.flatMap((el) => {
    const t = el.tags ?? {};
    const name = t["name:es"] ?? t.name ?? t.ref;
    if (el.type !== "relation" || !name) return [];
    const km = plainNumber(t.distance?.replace(/\s*km$/, ""), /^\d+(\.\d+)?$/);
    const detail = [t.ref !== name && t.ref, km !== null && `${String(km).replace(".", ",")} km`].filter(Boolean).join(" · ");
    const b = el.bounds;
    return [{ portal: "osm" as const, id: String(el.id), name, detail: detail || "Ruta señalizada", bounds: b ? ([b.minlon, b.minlat, b.maxlon, b.maxlat] as Bounds) : null }];
  });
}

const SKIP_ROLES = new Set(["alternative", "alternate", "excursion", "approach", "connection", "guidepost"]);
const JOIN_M = 15;

/** Une los caminos de una ruta de OpenStreetMap. Si hay huecos, usa el tramo continuo más largo. */
export function stitchRelation(el: OsmElement): { track: TrackPoint[]; incomplete: boolean } | null {
  const ways = (el.members ?? [])
    .filter((m) => m.type === "way" && !SKIP_ROLES.has(m.role))
    .map((m) => (m.geometry ?? []).filter((p): p is OsmPoint => !!p).map((p): LngLat => [p.lon, p.lat]))
    .filter((w) => w.length > 1);
  if (!ways.length) return null;
  const near = (a: LngLat, b: LngLat) => distanceM(a, b) <= JOIN_M;
  const touches = (p: LngLat, w: LngLat[]) => near(p, w[0]) || near(p, w.at(-1)!);
  const unused = new Set(ways.keys());
  const chains: LngLat[][] = [];

  while (unused.size) {
    const first = unused.values().next().value!;
    unused.delete(first);
    let chain = [...ways[first]];
    const second = ways[first + 1];
    if (second && !touches(chain.at(-1)!, second) && touches(chain[0], second)) chain.reverse();
    let cursor = first;
    for (;;) {
      const end = chain.at(-1)!;
      const order = [cursor + 1, ...unused].filter((i) => unused.has(i));
      const next = order.find((i) => touches(end, ways[i]));
      if (next !== undefined) {
        const w = near(end, ways[next][0]) ? ways[next] : [...ways[next]].reverse();
        for (const p of w.slice(1)) chain.push(p);
        unused.delete(next);
        cursor = next;
        continue;
      }
      const before = order.find((i) => touches(chain[0], ways[i]));
      if (before === undefined) break;
      const w = near(chain[0], ways[before].at(-1)!) ? ways[before] : [...ways[before]].reverse();
      chain = [...w.slice(0, -1), ...chain];
      unused.delete(before);
    }
    chains.push(chain);
  }

  const tracks = chains.map((c) => c.map(([lng, lat]): TrackPoint => ({ lng, lat, ele: null })));
  const lengths = tracks.map((t) => cumulativeDistances(t).at(-1)!);
  const longest = lengths.indexOf(Math.max(...lengths));
  const total = lengths.reduce((a, b) => a + b, 0);
  return { track: tracks[longest], incomplete: lengths[longest] < total * 0.98 };
}

const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];

async function overpass(query: string): Promise<OsmElement[]> {
  let last: unknown;
  for (const server of SERVERS) {
    try {
      const json = await requestJson(NAME, server, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": userAgent() },
        body: `data=${encodeURIComponent(query)}`,
        timeoutMs: 70000,
      });
      // Overpass avisa con «remark» cuando corta la respuesta: no se puede dar por completa.
      if (typeof json?.remark === "string" && /error|timed out/i.test(json.remark)) {
        throw new PortalError("ocupado", "La zona es demasiado grande. Acerca el mapa y prueba otra vez.");
      }
      return Array.isArray(json?.elements) ? json.elements : [];
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

const box = ([w, s, e, n]: Bounds) => `${s},${w},${n},${e}`;
const poiFilters = (area: string) => `(
nwr[tourism~"^(alpine_hut|wilderness_hut)$"](${area});nwr[shelter_type=basic_hut](${area});
nwr[natural=spring](${area});nwr[amenity=drinking_water](${area});
node[natural=peak](${area});nwr[tourism=viewpoint](${area}););out center meta;`;
const toPois = (els: OsmElement[]) => els.map(normalizePoi).filter((p): p is Poi => !!p);

export const poisInBounds = async (b: Bounds) => toPois(await overpass(`[out:json][timeout:60];${poiFilters(box(b))}`));

/** Puntos a menos de 1,5 km del camino. */
export async function poisNearTrack(track: TrackPoint[]): Promise<Poi[]> {
  const line = simplify(track, 100).map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`);
  const found = new Map<string, Poi>();
  for (let i = 0; i < Math.max(1, line.length - 1); i += 120) {
    const area = `around:1500,${line.slice(i, i + 121).join(",")}`;
    for (const p of toPois(await overpass(`[out:json][timeout:60];${poiFilters(area)}`))) found.set(p.id, p);
  }
  return [...found.values()];
}

export async function searchRoutes(text: string, bounds: Bounds | null): Promise<RouteSummary[]> {
  const q = text.trim().replace(/[\\"]/g, "").replace(/[.*+?^${}()|[\]]/g, "\\\\$&");
  const area = bounds ? `(${box(bounds)})` : "";
  const base = `relation[type=route][route~"^(hiking|foot)$"]`;
  const query = q ? `(${base}[name~"${q}",i]${area};${base}[ref~"^${q}$",i]${area};)` : `${base}${area}`;
  return routeSummaries(await overpass(`[out:json][timeout:60];${query};out tags bb 80;`));
}

export async function downloadOsmRoute(id: string): Promise<Route> {
  const [el] = await overpass(`[out:json][timeout:60];relation(${Number(id)});out meta geom;`);
  const joined = el && stitchRelation(el);
  if (!joined) throw new PortalError("respuesta", "Esta ruta está dividida en etapas o no tiene recorrido. Busca una de sus etapas.");
  return {
    id: `osm-${id}`,
    name: el.tags?.["name:es"] ?? el.tags?.name ?? el.tags?.ref ?? "Ruta sin nombre",
    source: { name: NAME, url: `https://www.openstreetmap.org/relation/${id}`, date: el.timestamp ?? null },
    eleSource: null,
    notice: joined.incomplete ? "OpenStreetMap tiene esta ruta con huecos o ramales. Se ha guardado su tramo continuo más largo." : null,
    track: joined.track,
  };
}
