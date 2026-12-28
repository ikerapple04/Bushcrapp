import { boundsOf } from "@/domain/geo";
import { parseGpx } from "@/domain/gpx";
import { poisAlong } from "@/domain/route-pois";
import type { Bounds, Poi, Route, RouteSummary, TrackPoint } from "@/domain/types";
import { endSession, getSessionView } from "@/navigation/session";
import { stopTracking } from "@/navigation/tracker";
import { fillElevations } from "@/offline/elevation";
import { onlineDem } from "@/offline/net";
import { deleteRouteMap, downloadRouteMap, SUPPORTED } from "@/offline/route-map";
import { downloadOuting } from "@/portals/camptocamp";
import { downloadOsmRoute, poisInBounds, poisNearTrack } from "@/portals/osm";
import { hutsInBounds, mergeHuts } from "@/portals/refuges-info";
import { getPois, replacePois } from "@/storage/pois";
import { deleteRouteRow, getRoute, saveRoute, setPoisStatus } from "@/storage/routes";
import { getSetting } from "@/storage/settings";

/** Guarda la ruta. Si no trae altitudes, las calcula; si no hay red, se calcularán al descargar el mapa. */
async function store(route: Route): Promise<string> {
  let toSave = route;
  if (route.eleSource === null) {
    const track = await fillElevations(route.track, onlineDem).catch(() => null);
    if (track) toSave = { ...route, track, eleSource: "terreno" };
  }
  await saveRoute(toSave);
  return route.id;
}

export async function downloadFromPortal(summary: RouteSummary): Promise<string> {
  const route =
    summary.portal === "osm" ? await downloadOsmRoute(summary.id) : await downloadOuting(summary.id, await getSetting("contact"));
  return store(route);
}

function fingerprint(track: TrackPoint[]): string {
  let h = 2166136261;
  for (const p of track) for (const n of [Math.round(p.lng * 1e5), Math.round(p.lat * 1e5)]) h = Math.imul(h ^ n, 16777619);
  return `${(h >>> 0).toString(36)}-${track.length}`;
}
const KNOWN = ["Wikiloc", "Komoot", "AllTrails", "Strava", "Outdooractive", "Visorando", "Garmin"];

export async function importGpx(xml: string, fileName: string | null): Promise<string> {
  const { name, creator, track } = parseGpx(xml);
  const app = KNOWN.find((k) => creator?.toLowerCase().includes(k.toLowerCase()));
  return store({
    id: `gpx-${fingerprint(track)}`,
    name: name ?? fileName?.replace(/\.gpx$/i, "") ?? "Ruta importada",
    source: { name: app ? `Archivo GPX de ${app}` : "Archivo GPX", url: "", date: null },
    eleSource: track.every((p) => p.ele !== null) ? "archivo" : null,
    notice: null,
    track,
  });
}

async function huts(bounds: Bounds): Promise<{ pois: Poi[]; missing: string | null }> {
  try {
    return { pois: await hutsInBounds(bounds), missing: null };
  } catch {
    return { pois: [], missing: "Refuges.info" };
  }
}

const NEAR_M = 1500;

/** Actualiza refugios, agua, cimas y miradores junto a la ruta. */
export async function refreshRoutePois(routeId: string): Promise<void> {
  const route = await getRoute(routeId);
  if (!route) return;
  const bounds = boundsOf(route.track, NEAR_M);
  const [osm, refuges] = await Promise.all([poisNearTrack(route.track), huts(bounds)]);
  const nearRefuges = poisAlong(route.track, refuges.pois, NEAR_M).map((p) => p.poi);
  const fresh = mergeHuts(osm, nearRefuges);
  // Si Refuges.info no contesta, sus refugios anteriores se conservan.
  const old = poisAlong(route.track, await getPois(bounds), NEAR_M - 50)
    .map((p) => p.poi)
    .filter((p) => !refuges.missing || !p.id.startsWith("refuges-"));
  await replacePois(old.map((p) => p.id), fresh);
  await setPoisStatus(routeId, refuges.missing);
}

/** Puntos de una zona del mapa general. Devuelve cuántos hay y qué portal ha fallado. */
export async function refreshZonePois(bounds: Bounds): Promise<{ count: number; missing: string | null }> {
  const [osm, refuges] = await Promise.all([poisInBounds(bounds), huts(bounds)]);
  const old = (await getPois(bounds)).filter((p) => !refuges.missing || !p.id.startsWith("refuges-"));
  const fresh = mergeHuts(osm, refuges.pois);
  await replacePois(old.map((p) => p.id), fresh);
  return { count: fresh.length, missing: refuges.missing };
}

/** Todo lo necesario para ir sin cobertura: mapa y puntos. Si uno falla, el otro se guarda igual. */
export async function downloadForOffline(routeId: string): Promise<void> {
  const [map, pois] = await Promise.allSettled([SUPPORTED ? downloadRouteMap(routeId) : Promise.resolve(), refreshRoutePois(routeId)]);
  if (map.status === "rejected") throw map.reason;
  if (pois.status === "rejected") throw pois.reason;
}

export async function removeRoute(routeId: string): Promise<void> {
  if (getSessionView()?.routeId === routeId) {
    await stopTracking();
    await endSession();
  }
  await deleteRouteMap(routeId);
  await deleteRouteRow(routeId);
}
