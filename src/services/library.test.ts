import type { Poi } from "@/domain/types";
import { getPois } from "@/storage/pois";
import { getRoute, listRoutes, saveRoute } from "@/storage/routes";
import { beginSession, getSessionView } from "@/navigation/session";
import { downloadForOffline, exportGpx, importGpx, refreshRoutePois, removeRoute, reverseRoute } from "./library";

jest.mock("expo-sqlite", () => require("@/testing/sqlite-mock"));
const mockOsm = jest.fn();
const mockHuts = jest.fn();
const mockMap = jest.fn();
const mockStop = jest.fn(async () => {});
jest.mock("@/portals/osm", () => ({ ...jest.requireActual("@/portals/osm"), poisNearTrack: () => mockOsm() }));
jest.mock("@/portals/refuges-info", () => ({ ...jest.requireActual("@/portals/refuges-info"), hutsInBounds: () => mockHuts() }));
jest.mock("@/offline/route-map", () => ({ downloadRouteMap: () => mockMap(), deleteRouteMap: async () => {} }));
jest.mock("@/offline/net", () => ({ onlineDem: async () => null }));
jest.mock("@/navigation/tracker", () => ({ stopTracking: () => mockStop() }));

const poi = (id: string, lat: number): Poi => ({ id, kind: "refugio", name: id, lng: 0.65, lat, ele: null, source: { name: id.startsWith("refuges") ? "Refuges.info" : "OpenStreetMap", url: "", date: null } });
const gpx = (name: string, creator = "Wikiloc - https://www.wikiloc.com") =>
  `<gpx creator="${creator}"><trk><name>${name}</name><trkseg><trkpt lat="42.63" lon="0.65"><ele>1500</ele></trkpt><trkpt lat="42.66" lon="0.65"><ele>1900</ele></trkpt></trkseg></trk></gpx>`;
const all = async () => (await getPois([0, 42, 1, 43])).map((p) => p.id).sort();

let id: string;
beforeEach(async () => {
  mockOsm.mockReset().mockResolvedValue([poi("osm-node-1", 42.64)]);
  mockHuts.mockReset().mockResolvedValue([poi("refuges-1", 42.65), poi("refuges-lejos", 42.9)]);
  mockMap.mockReset().mockResolvedValue(undefined);
  id = await importGpx(gpx("Ibón"), "x.gpx");
});

test("un GPX de Wikiloc conserva nombre, origen y altitudes; abrirlo dos veces no lo duplica", async () => {
  expect(await getRoute(id)).toMatchObject({ name: "Ibón", source: { name: "Archivo GPX de Wikiloc" }, eleSource: "archivo" });
  expect(await importGpx(gpx("Ibón"), "otro.gpx")).toBe(id);
  expect(await listRoutes()).toHaveLength(1);
});
test("junta los refugios de los dos portales y descarta los lejanos", async () => {
  await refreshRoutePois(id);
  expect(await all()).toEqual(["osm-node-1", "refuges-1"]);
  expect((await getRoute(id))!.poisMissing).toBeNull();
});
test("si Refuges.info falla, conserva lo que tenía y lo avisa", async () => {
  await refreshRoutePois(id);
  mockHuts.mockRejectedValue(new Error("caído"));
  await refreshRoutePois(id);
  expect(await all()).toEqual(["osm-node-1", "refuges-1"]);
  expect((await getRoute(id))!.poisMissing).toBe("Refuges.info");
});
test("si OpenStreetMap falla, no se da por descargado aunque el mapa haya ido bien", async () => {
  await saveRoute({ ...(await getRoute(id))!, id: "nueva" });
  mockOsm.mockRejectedValue(new Error("ocupado"));
  await expect(downloadForOffline("nueva")).rejects.toThrow("ocupado");
  expect(mockMap).toHaveBeenCalled();
  expect((await getRoute("nueva"))!.poisAt).toBeNull();
  await removeRoute("nueva");
});
test("borrar la ruta en marcha apaga el GPS", async () => {
  await beginSession(id);
  await removeRoute(id);
  expect(mockStop).toHaveBeenCalled();
  expect(getSessionView()).toBeNull();
  expect(await getRoute(id)).toBeNull();
});
test("los puntos de un GPX se guardan una vez, sobreviven al actualizar y se borran con su ruta", async () => {
  const xml = gpx("Con marcas").replace("<trk>", '<wpt lat="42.64" lon="0.65"><name>Vado</name></wpt><trk>').replace('lat="42.66"', 'lat="42.67"');
  const marked = await importGpx(xml, null);
  await importGpx(xml, null);
  mockOsm.mockResolvedValue([]);
  mockHuts.mockResolvedValue([]);
  await refreshRoutePois(marked);
  expect(await all()).toEqual([`marca-${marked}-0`]);
  expect((await exportGpx(marked))!.xml).toContain("<name>Vado</name>");
  await removeRoute(marked);
  expect(await all()).toEqual([]);
});
test("al revés cambia subida por bajada, y dos veces la deja como estaba", async () => {
  const before = (await getRoute(id))!;
  await reverseRoute(id);
  const after = (await getRoute(id))!;
  expect(after.track[0]).toEqual(before.track.at(-1));
  expect([after.stats.ascentM, after.stats.descentM]).toEqual([before.stats.descentM, before.stats.ascentM]);
  await reverseRoute(id);
  expect(await getRoute(id)).toEqual(before);
});
