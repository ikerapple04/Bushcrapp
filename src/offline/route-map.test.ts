import fs from "node:fs";
import { encode } from "fast-png";
import type { Route } from "@/domain/types";
import { getRoute, saveRoute } from "@/storage/routes";
import { deleteRouteMap, downloadRouteMap, getMapStatus, getOfflineFiles, stopDownload } from "./route-map";

jest.mock("expo-sqlite", () => require("@/testing/sqlite-mock"));
jest.mock("expo-file-system", () => require("@/testing/file-system-mock"));
const mockGet = jest.fn();
jest.mock("./net", () => ({ ...jest.requireActual("./net"), getBytes: (url: string, signal: AbortSignal) => mockGet(url, signal) }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));

const png = encode({ width: 256, height: 256, channels: 3, depth: 8, data: new Uint8Array(256 * 256 * 3).map((_, i) => [136, 0, 0][i % 3]) });
const serve = async (url: string) => {
  if (url.endsWith("/planet")) return new TextEncoder().encode(JSON.stringify({ tiles: ["https://x/{z}/{x}/{y}.pbf"] }));
  if (url.includes("terrarium")) return png;
  return new Uint8Array([1, 2, 3]);
};
const route: Route = {
  id: "osm-1", name: "R", source: { name: "t", url: "", date: null }, eleSource: null, notice: null,
  track: [{ lng: 0.65, lat: 42.63, ele: null }, { lng: 0.655, lat: 42.66, ele: null }],
};
/** Archivo del teléfono al que apunta una dirección del mapa. */
const onDisk = (source: object) => (source as { url: string }).url.replace("mbtiles://", "");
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
  expect(fs.existsSync(onDisk(files.vector)) && fs.existsSync(onDisk(files.dem))).toBe(true);
  expect(fs.existsSync(files.glyphs.replace("file://", "").replace("{fontstack}", "Noto Sans Regular").replace("{range}", "9472-9727"))).toBe(true);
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

test("si alguien borra los archivos, deja de figurar como disponible y se puede rehacer", async () => {
  await downloadRouteMap("osm-1");
  const files = (await getOfflineFiles("osm-1"))!;
  fs.rmSync(onDisk(files.vector));
  expect((await getMapStatus("osm-1")).state).toBe("parcial");
  await downloadRouteMap("osm-1");
  expect((await getMapStatus("osm-1")).state).toBe("completa");
});

test("borrar el mapa libera el espacio y conserva la ruta", async () => {
  await downloadRouteMap("osm-1");
  const files = (await getOfflineFiles("osm-1"))!;
  await deleteRouteMap("osm-1");
  expect(fs.existsSync(onDisk(files.vector))).toBe(false);
  expect((await getMapStatus("osm-1")).state).toBe("ninguna");
  expect(await getRoute("osm-1")).not.toBeNull();
});
