import { Directory, File, Paths } from "expo-file-system";
import { DEM_TILES, FONTS, FONT_URL, VECTOR_TILEJSON, type OfflineFiles } from "@/map/style";
import { getDb, notifyChange } from "@/storage/db";
import { getRoute, saveRoute } from "@/storage/routes";
import { DEM_ZOOM, fillElevations } from "./elevation";
import { decodeDem, getBytes, tileUrl } from "./net";
import { downloadMissing, openTileStore, readTile } from "./tile-store";
import { corridorTiles } from "./tiles";

export const SUPPORTED = true;
export type MapStatus = {
  state: "ninguna" | "parcial" | "descargando" | "completa";
  done: number;
  total: number;
  bytes: number;
};

const MIN_ZOOM = 8;
const MAX_ZOOM = 14;
/** Latín, acentos, puntuación y el triángulo de las cimas. */
const FONT_RANGES = ["0-255", "256-511", "512-767", "768-1023", "7680-7935", "8192-8447", "9472-9727"];

type Row = { route_id: string; dir: string; done: number; total: number; bytes: number; complete: number };
const active = new Map<string, AbortController>();

// Se guardan nombres y no rutas completas: en iPhone la carpeta de la app cambia al actualizarla.
const mapsDir = () => new Directory(Paths.document, "mapas");
const fontsDir = () => new Directory(Paths.document, "fuentes");
const path = (d: Directory) => decodeURIComponent(d.uri.replace(/^file:\/\//, "")).replace(/\/+$/, "");

async function getRow(routeId: string): Promise<Row | null> {
  return (await getDb()).getFirstAsync<Row>("SELECT * FROM maps WHERE route_id = ?", [routeId]);
}

function filesOf(row: Row): OfflineFiles | null {
  const dir = new Directory(mapsDir(), row.dir);
  if (!row.complete || !new File(dir, "base.mbtiles").exists || !new File(dir, "relieve.mbtiles").exists) return null;
  return { vector: `${path(dir)}/base.mbtiles`, dem: `${path(dir)}/relieve.mbtiles`, fontsDir: path(fontsDir()) };
}

export async function getMapStatus(routeId: string): Promise<MapStatus> {
  const row = await getRow(routeId);
  if (active.has(routeId)) return { state: "descargando", done: row?.done ?? 0, total: row?.total ?? 0, bytes: row?.bytes ?? 0 };
  if (!row) return { state: "ninguna", done: 0, total: 0, bytes: 0 };
  return { state: filesOf(row) ? "completa" : "parcial", done: row.done, total: row.total, bytes: row.bytes };
}

/** Archivos del mapa, solo si está completo. */
export async function getOfflineFiles(routeId: string): Promise<OfflineFiles | null> {
  const row = await getRow(routeId);
  return row && filesOf(row);
}

async function downloadFonts(signal: AbortSignal) {
  for (const font of FONTS) {
    const dir = new Directory(fontsDir(), font);
    dir.create({ intermediates: true, idempotent: true });
    for (const range of FONT_RANGES) {
      const file = new File(dir, `${range}.pbf`);
      if (file.exists) continue;
      const bytes = await getBytes(FONT_URL.replace("{fontstack}", encodeURIComponent(font)).replace("{range}", range), signal);
      if (!bytes) throw new Error("No se han podido descargar las letras del mapa");
      // Primero a un archivo temporal: si se corta, no queda uno a medias que parezca bueno.
      const tmp = new File(dir, `${range}.tmp`);
      if (tmp.exists) tmp.delete();
      await tmp.write(bytes);
      await tmp.move(file);
    }
  }
}

/** Descarga el mapa de una ruta. Se puede parar y continuar. */
export async function downloadRouteMap(routeId: string): Promise<void> {
  if (active.has(routeId)) return;
  const abort = new AbortController();
  active.set(routeId, abort);
  notifyChange();
  try {
    const route = await getRoute(routeId);
    if (!route) return;
    const db = await getDb();
    const vector = corridorTiles(route.track, MIN_ZOOM, MAX_ZOOM);
    const dem = corridorTiles(route.track, MIN_ZOOM, DEM_ZOOM);
    const total = vector.length + dem.length;

    let row = await getRow(routeId);
    if (row?.complete && !filesOf(row)) {
      await removeMap(row);
      row = null;
    }
    // Carpeta nueva en cada descarga: el motor del mapa recuerda los archivos que ya abrió.
    const dirName = row?.dir ?? `${routeId.replace(/[^\w-]/g, "_")}-${Date.now()}`;
    const dir = new Directory(mapsDir(), dirName);
    dir.create({ intermediates: true, idempotent: true });
    let bytes = row?.bytes ?? 0;
    await db.runAsync(
      `INSERT INTO maps (route_id, dir, done, total, bytes, complete) VALUES (?, ?, 0, ?, 0, 0)
       ON CONFLICT (route_id) DO UPDATE SET total = excluded.total, complete = 0`,
      [routeId, dirName, total],
    );
    const progress = async (done: number, newBytes: number) => {
      bytes += newBytes;
      await db.runAsync("UPDATE maps SET done = ?, bytes = ? WHERE route_id = ? AND dir = ?", [done, bytes, routeId, dirName]);
      notifyChange();
    };

    await downloadFonts(abort.signal);
    const tilejson = await getBytes(VECTOR_TILEJSON, abort.signal);
    const template: string = JSON.parse(new TextDecoder().decode(tilejson!)).tiles[0];

    const zooms = (max: number) => ({ minzoom: String(MIN_ZOOM), maxzoom: String(max) });
    const base = await openTileStore(path(dir), "base.mbtiles", { name: "base", format: "pbf", ...zooms(MAX_ZOOM) });
    try {
      await downloadMissing(base, vector, (t, s) => getBytes(tileUrl(template, t), s), abort.signal, (d, b) => void progress(d, b));
    } finally {
      await base.closeAsync();
    }
    const relief = await openTileStore(path(dir), "relieve.mbtiles", { name: "relieve", format: "png", encoding: "terrarium", ...zooms(DEM_ZOOM) });
    try {
      await downloadMissing(relief, dem, (t, s) => getBytes(tileUrl(DEM_TILES, t), s), abort.signal, (d, b) => void progress(vector.length + d, b));
      if (route.eleSource === null) {
        const track = await fillElevations(route.track, async (t) => {
          const data = await readTile(relief, t);
          return data && decodeDem(data);
        });
        if (track && !abort.signal.aborted) await saveRoute({ ...route, track, eleSource: "terreno" });
      }
    } finally {
      await relief.closeAsync();
    }
    await db.runAsync("UPDATE maps SET done = total, complete = 1 WHERE route_id = ? AND dir = ?", [routeId, dirName]);
  } finally {
    active.delete(routeId);
    notifyChange();
  }
}

export function stopDownload(routeId: string) {
  active.get(routeId)?.abort();
}

async function removeMap(row: Row) {
  const dir = new Directory(mapsDir(), row.dir);
  if (dir.exists) dir.delete();
  await (await getDb()).runAsync("DELETE FROM maps WHERE route_id = ?", [row.route_id]);
}

export async function deleteRouteMap(routeId: string): Promise<void> {
  stopDownload(routeId);
  while (active.has(routeId)) await new Promise((r) => setTimeout(r, 50));
  const row = await getRow(routeId);
  if (row) await removeMap(row);
  notifyChange();
}
