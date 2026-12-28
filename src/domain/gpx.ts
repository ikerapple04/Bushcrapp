import { XMLParser } from "fast-xml-parser";
import { distanceM } from "./geo";
import type { TrackPoint } from "./types";

export class GpxError extends Error {
  constructor(public code: "invalido" | "sin-recorrido") {
    super(code === "invalido" ? "Este archivo no es un GPX válido." : "Este archivo no contiene una ruta.");
    this.name = "GpxError";
  }
}

const LISTS = new Set(["trk", "trkseg", "trkpt", "rte", "rtept", "wpt"]);
// Las entidades se resuelven aquí y no en el lector, que limita su número por seguridad.
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: false,
  isArray: (name) => LISTS.has(name),
});

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code: string) => {
    if (code[0] !== "#") return NAMED[code] ?? all;
    const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });

const text = (v: unknown): string | null => {
  const raw = v && typeof v === "object" ? (v as Record<string, unknown>)["#text"] : v;
  return typeof raw === "string" && raw.trim() ? decode(raw.trim()) : null;
};

type XmlPoint = { lat?: string; lon?: string; ele?: unknown; name?: unknown; desc?: unknown; cmt?: unknown };
export type Waypoint = TrackPoint & { name: string | null; note: string | null };
const MAX_WAYPOINTS = 300;
/** Un salto mayor entre dos tramos no es un corte del GPS: falta camino. */
const GAP_M = 300;

function toPoint(p: XmlPoint): TrackPoint {
  const lat = Number(p?.lat ?? NaN);
  const lng = Number(p?.lon ?? NaN);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) throw new GpxError("invalido");
  const ele = Number(text(p.ele) ?? NaN);
  return { lng, lat, ele: Number.isFinite(ele) ? ele : null };
}

export type ParsedGpx = {
  name: string | null;
  creator: string | null;
  track: TrackPoint[];
  waypoints: Waypoint[];
  /** El archivo tiene tramos separados y se han unido en línea recta. */
  gaps: boolean;
};

function toWaypoint(w: XmlPoint): Waypoint[] {
  try {
    const name = text(w.name);
    const note = text(w.desc) ?? text(w.cmt);
    return [{ ...toPoint(w), name, note: note === name ? null : note }];
  } catch {
    // Un punto mal escrito no impide abrir la ruta.
    return [];
  }
}

export function parseGpx(xml: string): ParsedGpx {
  let gpx: any;
  try {
    gpx = parser.parse(xml)?.gpx;
  } catch {
    throw new GpxError("invalido");
  }
  if (gpx === undefined) throw new GpxError("invalido");
  if (!gpx || typeof gpx !== "object") throw new GpxError("sin-recorrido");

  const segments: XmlPoint[][] = (gpx.trk ?? []).flatMap((t: any) => (t?.trkseg ?? []).map((s: any) => s?.trkpt ?? []));
  const usingTracks = segments.some((s) => s.length > 0);
  const parts: XmlPoint[][] = usingTracks ? segments : (gpx.rte ?? []).map((r: any) => r?.rtept ?? []);

  const track: TrackPoint[] = [];
  let gaps = false;
  for (const part of parts) {
    part.forEach((r, i) => {
      const p = toPoint(r);
      const last = track.at(-1);
      if (last && i === 0 && distanceM([last.lng, last.lat], [p.lng, p.lat]) > GAP_M) gaps = true;
      if (!last || last.lat !== p.lat || last.lng !== p.lng) track.push(p);
    });
  }
  if (track.length < 2) throw new GpxError("sin-recorrido");
  const owner = (usingTracks ? gpx.trk : gpx.rte)[0];
  return { name: text(owner?.name) ?? text(gpx.metadata?.name), creator: text(gpx.creator), track, gaps, waypoints: ((gpx.wpt ?? []) as XmlPoint[]).slice(0, MAX_WAYPOINTS).flatMap(toWaypoint) };
}
