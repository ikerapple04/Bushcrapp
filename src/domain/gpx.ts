import { XMLParser } from "fast-xml-parser";
import type { TrackPoint } from "./types";

export class GpxError extends Error {
  constructor(public code: "invalido" | "sin-recorrido") {
    super(code === "invalido" ? "Este archivo no es un GPX válido." : "Este archivo no contiene una ruta.");
    this.name = "GpxError";
  }
}

const LISTS = new Set(["trk", "trkseg", "trkpt", "rte", "rtept"]);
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

type XmlPoint = { lat?: string; lon?: string; ele?: unknown };

function toPoint(p: XmlPoint): TrackPoint {
  const lat = Number(p?.lat ?? NaN);
  const lng = Number(p?.lon ?? NaN);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) throw new GpxError("invalido");
  const ele = Number(text(p.ele) ?? NaN);
  return { lng, lat, ele: Number.isFinite(ele) ? ele : null };
}

export function parseGpx(xml: string): { name: string | null; creator: string | null; track: TrackPoint[] } {
  let gpx: any;
  try {
    gpx = parser.parse(xml)?.gpx;
  } catch {
    throw new GpxError("invalido");
  }
  if (gpx === undefined) throw new GpxError("invalido");
  if (!gpx || typeof gpx !== "object") throw new GpxError("sin-recorrido");

  const fromTracks: XmlPoint[] = (gpx.trk ?? []).flatMap((t: any) => (t?.trkseg ?? []).flatMap((s: any) => s?.trkpt ?? []));
  const usingTracks = fromTracks.length > 0;
  const raw: XmlPoint[] = usingTracks ? fromTracks : (gpx.rte ?? []).flatMap((r: any) => r?.rtept ?? []);

  const track: TrackPoint[] = [];
  for (const r of raw) {
    const p = toPoint(r);
    const last = track.at(-1);
    if (!last || last.lat !== p.lat || last.lng !== p.lng) track.push(p);
  }
  if (track.length < 2) throw new GpxError("sin-recorrido");
  const owner = (usingTracks ? gpx.trk : gpx.rte)[0];
  return { name: text(owner?.name) ?? text(gpx.metadata?.name), creator: text(gpx.creator), track };
}
