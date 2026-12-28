import { DEM_TILES, FONTS, VECTOR_TILEJSON, type OfflineFiles } from "@/map/style";
import { notifyChange } from "@/storage/changes";
import { get, keysUnder, under, update, write } from "@/storage/idb";
import { getRoute, saveRoute } from "@/storage/routes.web";
import { downloadTiles, tileKey, type GotTile } from "./download-tiles";
import { DEM_ZOOM, fillElevations } from "./elevation";
import { FONT_RANGES, FONTS_FAILED, fontUrl, MAX_ZOOM, MIN_ZOOM, type MapStatus } from "./map-files";
import { decodeDem, getBytes, tileUrl } from "./net";
import { corridorTiles } from "./tiles";

export type { MapStatus };

/** Direcciones que el mapa pide a la base de datos del navegador en vez de a internet. */
export const SCHEME = "mapa";
/** «cualquiera»: busca la tesela en todos los mapas descargados. */
const ANY = "cualquiera/";
type Row = { done: number; total: number; bytes: number; complete: boolean };
const active = new Map<string, AbortController>();

/** Un trozo de mapa guardado; null si no se descargó o si ahí no hay nada. */
export async function readMapFile(path: string): Promise<Uint8Array | null> {
  if (!path.startsWith(ANY)) return (await get<Uint8Array | null>("files", path)) ?? null;
  for (const id of await keysUnder("maps", "")) {
    const found = await get<Uint8Array | null>("files", id + path.slice(ANY.length - 1));
    if (found) return found;
  }
  return null;
}

export async function getMapStatus(routeId: string): Promise<MapStatus> {
  const { done, total, bytes, complete } = (await get<Row>("maps", routeId)) ?? { done: 0, total: 0, bytes: 0, complete: null };
  const state = active.has(routeId) ? "descargando" : complete === null ? "ninguna" : complete ? "completa" : "parcial";
  return { state, done, total, bytes };
}

/** De dónde leer el mapa, solo si está completo. */
export async function getOfflineFiles(routeId: string): Promise<OfflineFiles | null> {
  return (await get<Row>("maps", routeId))?.complete ? filesIn(routeId) : null;
}

/** Un solo mapa con todo lo descargado, para la pantalla general sin conexión. */
export const getAllOfflineFiles = async (): Promise<OfflineFiles | null> => ((await keysUnder("maps", "")).length ? filesIn(ANY.slice(0, -1)) : null);

function filesIn(folder: string): OfflineFiles {
  const tiles = (layer: string, maxzoom: number) => ({ tiles: [`${SCHEME}://${folder}/${layer}/{z}/{x}/{y}`], minzoom: MIN_ZOOM, maxzoom });
  return { vector: tiles("base", MAX_ZOOM), dem: tiles("relieve", DEM_ZOOM), glyphs: `${SCHEME}://fuentes/{fontstack}/{range}` };
}

async function downloadFonts(signal: AbortSignal) {
  const ready = new Set(await keysUnder("files", "fuentes/"));
  for (const font of FONTS) {
    for (const range of FONT_RANGES) {
      const path = `fuentes/${font}/${range}`;
      if (ready.has(path)) continue;
      const bytes = await getBytes(fontUrl(font, range), signal);
      if (!bytes) throw new Error(FONTS_FAILED);
      await write(["files"], (store) => store("files").put(bytes, path));
    }
  }
}

/** Descarga el mapa de una ruta. Se puede parar y continuar. */
export async function downloadRouteMap(routeId: string): Promise<void> {
  if (active.has(routeId)) return;
  const abort = new AbortController();
  active.set(routeId, abort);
  notifyChange("mapas");
  try {
    const route = await getRoute(routeId);
    if (!route) return;
    // Pide al navegador que no borre lo guardado cuando le falte espacio.
    void navigator.storage?.persist?.().catch(() => false);
    const vector = corridorTiles(route.track, MIN_ZOOM, MAX_ZOOM);
    const dem = corridorTiles(route.track, MIN_ZOOM, DEM_ZOOM);
    const total = vector.length + dem.length;
    await update<Row>("maps", routeId, (old) => ({ bytes: 0, ...old, done: 0, total, complete: false }));
    const progress = async (done: number, newBytes: number) => {
      await update<Row>("maps", routeId, (old) => old && { ...old, done, bytes: old.bytes + newBytes });
      notifyChange("mapas");
    };

    const layer = async (name: string, template: string, tiles: typeof vector, before: number) => {
      const folder = `${routeId}/${name}/`;
      const ready = new Set((await keysUnder("files", folder)).map((k) => k.slice(folder.length)));
      const save = (batch: GotTile[]) =>
        write(["files"], (store) => {
          for (const { t, data } of batch) store("files").put(data?.length ? data : null, folder + tileKey(t));
        });
      await downloadTiles(ready, save, tiles, (t, s) => getBytes(tileUrl(template, t), s), abort.signal, (d, b) => void progress(before + d, b));
    };

    await downloadFonts(abort.signal);
    const tilejson = await getBytes(VECTOR_TILEJSON, abort.signal);
    await layer("base", JSON.parse(new TextDecoder().decode(tilejson!)).tiles[0], vector, 0);
    await layer("relieve", DEM_TILES, dem, vector.length);
    if (route.eleSource === null) {
      const track = await fillElevations(route.track, async (t) => {
        const data = await readMapFile(`${routeId}/relieve/${tileKey(t)}`);
        return data && decodeDem(data);
      });
      if (track && !abort.signal.aborted) await saveRoute({ ...route, track, eleSource: "terreno" });
    }
    await update<Row>("maps", routeId, (old) => old && { ...old, done: total, complete: true });
  } finally {
    active.delete(routeId);
    notifyChange("mapas");
  }
}

export function stopDownload(routeId: string) {
  active.get(routeId)?.abort();
}

export async function deleteRouteMap(routeId: string): Promise<void> {
  stopDownload(routeId);
  while (active.has(routeId)) await new Promise((r) => setTimeout(r, 50));
  await write(["maps", "files"], (store) => {
    store("maps").delete(routeId);
    store("files").delete(under(`${routeId}/`));
  });
  notifyChange("mapas");
}
