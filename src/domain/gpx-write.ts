import type { Poi, Route } from "./types";

const xml = (s: string) =>
  s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const ele = (v: number | null) => (v === null ? "" : `<ele>${v}</ele>`);

/** La ruta y sus puntos en GPX, para llevarla a otro dispositivo o a otra app. */
export function toGpx(route: Pick<Route, "name" | "track">, points: Poi[]): string {
  const at = (p: { lng: number; lat: number }) => `lat="${p.lat}" lon="${p.lng}"`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Rutas de montaña" xmlns="http://www.topografix.com/GPX/1/1">',
    ...points.map((p) => `<wpt ${at(p)}>${ele(p.ele)}<name>${xml(p.name ?? "")}</name>${p.note ? `<desc>${xml(p.note)}</desc>` : ""}</wpt>`),
    `<trk><name>${xml(route.name)}</name><trkseg>`,
    ...route.track.map((p) => `<trkpt ${at(p)}>${ele(p.ele)}</trkpt>`),
    "</trkseg></trk></gpx>",
  ].join("\n");
}
