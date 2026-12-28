import "fake-indexeddb/auto";
import { encode } from "fast-png";
import type { Route } from "@/domain/types";
import { getRoute, saveRoute } from "@/storage/routes.web";
import { deleteRouteMap, downloadRouteMap, getAllOfflineFiles, getMapStatus, getOfflineFiles, readMapFile, stopDownload } from "./route-map.web";

const mockGet = jest.fn();
jest.mock("./net", () => ({ ...jest.requireActual("./net"), getBytes: (url: string, signal: AbortSignal) => mockGet(url, signal) }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));

const png = encode({ width: 256, height: 256, channels: 3, depth: 8, data: new Uint8Array(256 * 256 * 3).map((_, i) => [136, 0, 0][i % 3]) });
const serve = async (url: string) => {
  if (url.endsWith("/planet")) return new TextEncoder().encode(JSON.stringify({ tiles: ["https://x/{z}/{x}/{y}.pbf"] }));
  if (url.includes("terrarium")) return png;
  return new Uint8Array([1, 2, 3]);
};
const tile = { z: "8", x: "128", y: "94" };
const route: Route = {
  id: "osm-1", name: "R", source: { name: "t", url: "", date: null }, eleSource: null, notice: null,
  track: [{ lng: 0.65, lat: 42.63, ele: null }, { lng: 0.655, lat: 42.66, ele: null }],
};
/** Lee un trozo de mapa por la dirección que usa el mapa. */
const readUrl = (template: string, values: Record<string, string>) =>
  readMapFile(Object.entries(values).reduce((u, [k, v]) => u.replace(`{${k}}`, v), template.replace("mapa://", "")));
const firstTile = (source: object) => readUrl((source as { tiles: string[] }).tiles[0], tile);
beforeEach(async () => {
  mockGet.mockReset().mockImplementation(serve);
  await deleteRouteMap("osm-1");
  await saveRoute(route);
});

test("completa: archivos en su sitio, letras guardadas y altitudes rellenadas", async () => {
  expect(await getOfflineFiles("osm-1")).toBeNull();
  await downloadRouteMap("osm-1");
  const status = await getMapStatus("osm-1");
  expect(status).toMatchObject({ state: "completa", done: status.total });
  expect(status.bytes).toBeGreaterThan(0);
  const files = (await getOfflineFiles("osm-1"))!;
  expect([...(await firstTile(files.vector))!]).toEqual([1, 2, 3]);
  expect((await firstTile(files.dem))!.length).toBe(png.length);
  expect(await readUrl(files.glyphs, { fontstack: "Noto Sans Regular", range: "9472-9727" })).not.toBeNull();
  expect(await getRoute("osm-1")).toMatchObject({ eleSource: "terreno", track: [{ ele: 2048 }, { ele: 2048 }] });
});

test("si se para no figura como disponible, y al continuar termina", async () => {
  let n = 0;
  mockGet.mockImplementation(async (url: string, signal: AbortSignal) => {
    if (/\.pbf$/.test(url) && url.startsWith("https://x/") && ++n === 10) stopDownload("osm-1");
    if (signal.aborted) throw new Error("parada");
    return serve(url);
  });
  await expect(downloadRouteMap("osm-1")).rejects.toThrow();
  const half = await getMapStatus("osm-1");
  expect(half.state).toBe("parcial");
  expect(half.done).toBeGreaterThan(0);
  expect(await getOfflineFiles("osm-1")).toBeNull();

  mockGet.mockReset().mockImplementation(serve);
  await downloadRouteMap("osm-1");
  expect((await getMapStatus("osm-1")).state).toBe("completa");
  expect(mockGet.mock.calls.filter(([u]) => u.startsWith("https://x/")).length).toBeLessThan(half.total);
});

test("borrar el mapa libera el espacio y conserva la ruta", async () => {
  await downloadRouteMap("osm-1");
  const files = (await getOfflineFiles("osm-1"))!;
  await deleteRouteMap("osm-1");
  expect(await firstTile(files.vector)).toBeNull();
  expect((await getMapStatus("osm-1")).state).toBe("ninguna");
  expect(await getRoute("osm-1")).not.toBeNull();
});

test("borrar una ruta no toca los mapas de otra con un nombre parecido", async () => {
  await saveRoute({ ...route, id: "osm-12" });
  await downloadRouteMap("osm-12");
  await downloadRouteMap("osm-1");
  await deleteRouteMap("osm-1");
  expect(await firstTile((await getOfflineFiles("osm-12"))!.vector)).not.toBeNull();
});

test("una tesela vacía no se vuelve a pedir", async () => {
  mockGet.mockImplementation(async (url: string) => (url.startsWith("https://x/14/") ? null : serve(url)));
  await downloadRouteMap("osm-1");
  mockGet.mockClear();
  await downloadRouteMap("osm-1");
  expect(mockGet.mock.calls.filter(([u]) => u.startsWith("https://x/"))).toEqual([]);
});
test("el mapa general sin conexión encuentra las teselas de cualquier ruta", async () => {
  await downloadRouteMap("osm-1");
  const files = (await getAllOfflineFiles())!;
  expect([...(await firstTile(files.vector))!]).toEqual([1, 2, 3]);
  expect(await readUrl((files.vector as { tiles: string[] }).tiles[0], { z: "8", x: "1", y: "1" })).toBeNull();
});
