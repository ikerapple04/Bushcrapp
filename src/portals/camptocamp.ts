import { formatDate } from "@/domain/format";
import { fromMercator, toMercator } from "@/domain/geo";
import type { Bounds, Route, RouteSummary, TrackPoint } from "@/domain/types";
import { PortalError, requestJson, userAgent } from "./http";

const NAME = "Camptocamp";
const API = "https://api.camptocamp.org";
const title = (d: any): string => {
  const locales: any[] = Array.isArray(d?.locales) ? d.locales : [];
  return (locales.find((l) => l.lang === "es") ?? locales[0])?.title ?? "Salida sin título";
};

export function parseOutings(json: any): RouteSummary[] {
  const docs: any[] = Array.isArray(json?.documents) ? json.documents : [];
  return docs
    .filter((d) => d?.document_id && d.geometry?.has_geom_detail)
    .map((d) => ({
      portal: "camptocamp" as const,
      id: String(d.document_id),
      name: title(d),
      detail: [formatDate(d.date_start ?? null), d.height_diff_up && `+${d.height_diff_up} m`].filter(Boolean).join(" · ") || "Salida",
      bounds: null,
    }));
}

export function parseOuting(d: any): Route | null {
  let geom: any;
  try {
    geom = JSON.parse(d?.geometry?.geom_detail);
  } catch {
    return null;
  }
  const lines: number[][][] = geom?.type === "LineString" ? [geom.coordinates] : geom?.type === "MultiLineString" ? geom.coordinates : [];
  let track = lines.flat().map(([x, y, z]): TrackPoint => {
    const [lng, lat] = fromMercator([x, y]);
    return { lng, lat, ele: typeof z === "number" ? z : null };
  });
  if (track.length < 2) return null;
  if (track.every((p) => !p.ele)) track = track.map((p) => ({ ...p, ele: null }));
  return {
    id: `camptocamp-${d.document_id}`,
    name: title(d),
    source: { name: NAME, url: `https://www.camptocamp.org/outings/${d.document_id}`, date: d.date_start ?? null },
    eleSource: track.every((p) => p.ele !== null) ? "archivo" : null,
    notice: "Recorrido de una persona concreta, con las condiciones de ese día.",
    track,
  };
}

function headers(contact: string | null) {
  // El navegador no deja enviar el contacto, y sin él Camptocamp no quiere que se use su servicio.
  if (process.env.EXPO_OS === "web") throw new PortalError("falta-contacto", "Las salidas de Camptocamp solo se pueden buscar desde la app del teléfono.");
  if (!contact) {
    throw new PortalError("falta-contacto", "Camptocamp pide un contacto para usar su servicio. Escríbelo en Ajustes.");
  }
  return { headers: { "User-Agent": userAgent(contact) } };
}

export async function searchOutings(text: string, bounds: Bounds | null, contact: string | null): Promise<RouteSummary[]> {
  const init = headers(contact);
  const params = [`act=hiking`, `trk=true`, `limit=50`, `pl=es`];
  if (text.trim()) params.push(`q=${encodeURIComponent(text.trim())}`);
  if (bounds) {
    const [a, b] = [toMercator([bounds[0], bounds[1]]), toMercator([bounds[2], bounds[3]])];
    params.push(`bbox=${encodeURIComponent([...a, ...b].map(Math.round).join(","))}`);
  }
  return parseOutings(await requestJson(NAME, `${API}/outings?${params.join("&")}`, init));
}

export async function downloadOuting(id: string, contact: string | null): Promise<Route> {
  const route = parseOuting(await requestJson(NAME, `${API}/outings/${Number(id)}`, headers(contact)));
  if (!route) throw new PortalError("respuesta", "Esta salida no tiene recorrido.");
  return route;
}
