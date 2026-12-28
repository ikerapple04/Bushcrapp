import { boundsOf, simplify } from "@/domain/geo";
import { routeStats } from "@/domain/route-stats";
import type { Bounds, LngLat, Route, RouteStats, TrackPoint } from "@/domain/types";
import { getDb, notifyChange } from "./db";

/** Lo necesario para listar una ruta sin leer su recorrido completo. */
export type SavedRoute = Omit<Route, "track"> & {
  stats: RouteStats;
  bounds: Bounds;
  /** Recorrido simplificado, para dibujarlo en listas y en el mapa general. */
  preview: LngLat[];
  savedAt: string;
  poisAt: string | null;
  poisMissing: string | null;
};

type Row = { id: string; meta: string; track: string; saved_at: string; pois_at: string | null; pois_missing: string | null };
const toSaved = (r: Omit<Row, "track">): SavedRoute => ({
  ...JSON.parse(r.meta), id: r.id, savedAt: r.saved_at, poisAt: r.pois_at, poisMissing: r.pois_missing,
});
const COLUMNS = "id, meta, saved_at, pois_at, pois_missing";

export async function saveRoute(route: Route): Promise<void> {
  const { id, track, ...rest } = route;
  const meta = {
    ...rest,
    stats: routeStats(track),
    bounds: boundsOf(track),
    preview: simplify(track, 15).map((p): LngLat => [p.lng, p.lat]),
  };
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO routes (id, meta, track, saved_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET meta = excluded.meta, track = excluded.track`,
    [id, JSON.stringify(meta), JSON.stringify(track.map((p) => [p.lng, p.lat, p.ele])), new Date().toISOString()],
  );
  notifyChange();
}

export async function listRoutes(): Promise<SavedRoute[]> {
  const db = await getDb();
  return (await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM routes ORDER BY saved_at DESC`)).map(toSaved);
}

export async function getRoute(id: string): Promise<(SavedRoute & { track: TrackPoint[] }) | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>(`SELECT ${COLUMNS}, track FROM routes WHERE id = ?`, [id]);
  if (!row) return null;
  const track = (JSON.parse(row.track) as [number, number, number | null][]).map(([lng, lat, ele]) => ({ lng, lat, ele }));
  return { ...toSaved(row), track };
}

export async function renameRoute(id: string, name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE routes SET meta = json_set(meta, '$.name', ?) WHERE id = ?", [name, id]);
  notifyChange();
}

export async function deleteRouteRow(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM routes WHERE id = ?", [id]);
  notifyChange();
}

export async function setPoisStatus(id: string, missing: string | null): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE routes SET pois_at = ?, pois_missing = ? WHERE id = ?", [new Date().toISOString(), missing, id]);
  notifyChange();
}
