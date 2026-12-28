import type { Poi, Route } from "@/domain/types";
import "fake-indexeddb/auto";
import * as phonePois from "./pois";
import * as webPois from "./pois.web";
import * as phoneRoutes from "./routes";
import * as webRoutes from "./routes.web";
import * as phoneSettings from "./settings";
import * as webSettings from "./settings.web";

jest.mock("expo-sqlite", () => require("@/testing/sqlite-mock"));

const route: Route = {
  id: "osm-1", name: "L'Aneto \"3404\"", source: { name: "OpenStreetMap", url: "u", date: null }, eleSource: "archivo", notice: null,
  track: [{ lng: 0.6, lat: 42.6, ele: 2000 }, { lng: 0.61, lat: 42.61, ele: 2300 }, { lng: 0.62, lat: 42.6, ele: 2100 }],
};
const poi = (id: string, lat: number): Poi => ({ id, kind: "agua", name: null, lng: 0.6, lat, ele: null, source: route.source, water: { drinkable: null } });

describe.each([
  ["teléfono", { ...phonePois, ...phoneRoutes, ...phoneSettings }],
  ["navegador", { ...webPois, ...webRoutes, ...webSettings }],
])("%s", (_, { getPoi, getPois, replacePois, deleteRouteRow, getRoute, listRoutes, saveRoute, setPoisStatus, getSetting, setSetting }) => {
  test("guardar, listar, abrir, actualizar y borrar una ruta", async () => {
    await saveRoute(route);
    const [listed] = await listRoutes();
    expect(listed).toMatchObject({ id: "osm-1", name: route.name, stats: { ascentM: 300, descentM: 200 }, poisAt: null });
    expect(listed).not.toHaveProperty("track");
    expect((await getRoute("osm-1"))!.track).toEqual(route.track);
    await setPoisStatus("osm-1", null);
    await saveRoute({ ...route, name: "Otra vez" });
    expect(await getRoute("osm-1")).toMatchObject({ name: "Otra vez", poisAt: expect.any(String) });
    await deleteRouteRow("osm-1");
    expect(await getRoute("osm-1")).toBeNull();
  });
  test("los puntos se sustituyen a la vez", async () => {
    await replacePois([], [poi("a", 42.6), poi("b", 43)]);
    await Promise.all([replacePois(["a"], [poi("c", 42.6)]), replacePois([], [poi("d", 42.6)])]);
    expect(await getPoi("a")).toBeNull();
    expect((await getPois([0, 42, 1, 42.9])).map((p) => p.id).sort()).toEqual(["c", "d"]);
  });
  test("ajustes", async () => {
    expect(await getSetting("contact")).toBeNull();
    await setSetting("contact", "x");
    expect(await getSetting("contact")).toBe("x");
    await setSetting("contact", null);
    expect(await getSetting("contact")).toBeNull();
  });
});
