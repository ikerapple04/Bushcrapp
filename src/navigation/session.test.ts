import type { Poi, Route } from "@/domain/types";
import { replacePois } from "@/storage/pois";
import { saveRoute } from "@/storage/routes";
import { beginSession, endSession, forgetForTests, getSessionView, handleFixes, restoreSession, type Fix } from "./session";

jest.mock("expo-sqlite", () => require("@/testing/sqlite-mock"));

const M = 1 / 111195;
const source = { name: "t", url: "", date: null };
const route: Route = {
  id: "r", name: "R", source, eleSource: "archivo", notice: null,
  track: Array.from({ length: 101 }, (_, i) => ({ lng: 0, lat: 42 + i * 100 * M, ele: 1000 + i * 10 })),
};
const hut: Poi = { id: "h", kind: "refugio", name: "H", lng: 0, lat: 42 + 5000 * M, ele: null, source };
let clock = 1000;
const at = (northM: number, eastM = 0, accuracyM: number | null = 8): Fix => ({
  position: [(eastM * M) / Math.cos((42 * Math.PI) / 180), 42 + northM * M], accuracyM, at: (clock += 1000),
});
const alerts: number[] = [];
const push = (...f: Fix[]) => handleFixes(f, (d) => void alerts.push(Math.round(d)));

beforeAll(async () => {
  await saveRoute(route);
  await replacePois([], [hut]);
});
beforeEach(async () => {
  alerts.length = 0;
  await endSession();
  await beginSession("r");
});

test("avanza y anuncia el siguiente refugio", async () => {
  await push(at(0), at(1000));
  const p = getSessionView()!.progress!;
  expect(Math.round(p.alongM / 10)).toBe(100);
  expect(p.nextHut!.poi.id).toBe("h");
  expect(Math.round(p.nextHut!.distanceM / 10)).toBe(400);
});
test("un refugio cerrado o destruido no se anuncia como siguiente", async () => {
  const closed: Poi = { ...hut, id: "x", lat: 42 + 3000 * M, hut: { guarded: false, capacity: null, phone: null, website: null, openingHours: null, notice: "Destruido", closed: true } };
  await replacePois([], [closed]);
  await beginSession("r");
  await push(at(0), at(1000));
  expect(getSessionView()!.progress!.nextHut!.poi.id).toBe("h");
  await replacePois(["x"], []);
});
test("avisa una vez al salirse, también con posiciones por lotes", async () => {
  await push(at(1000), at(1000, 80), at(1010, 90), at(1020, 100), at(1030, 110));
  expect(alerts).toHaveLength(1);
  expect(getSessionView()!.offRoute).toBe(true);
  await push(at(1030, 10));
  expect(getSessionView()!.offRoute).toBe(false);
});
test("sigue tras un cierre de la app, sin perder progreso ni repetir el aviso", async () => {
  await push(at(1000), at(1000, 80), at(1010, 90), at(1020, 100));
  forgetForTests();
  expect(getSessionView()).toBeNull();
  await push(at(1030, 110), at(1040, 120), at(1050, 130));
  expect(alerts).toHaveLength(1);
  expect(getSessionView()!.progress!.alongM).toBeGreaterThan(1000);
});
test("una posición mala no mueve el progreso", async () => {
  await push(at(1000));
  await push(at(4000, 0, 300));
  expect(Math.round(getSessionView()!.progress!.alongM / 100)).toBe(10);
  expect(getSessionView()!.fix!.accuracyM).toBe(300);
});
test("terminada, las posiciones que lleguen tarde no la resucitan", async () => {
  const late = push(at(1000));
  await endSession();
  await late;
  await push(at(1100));
  expect(getSessionView()).toBeNull();
  expect(await restoreSession()).toBeNull();
});
test("no empieza si la ruta no existe", async () => {
  expect(await beginSession("nada")).toBe(false);
});
