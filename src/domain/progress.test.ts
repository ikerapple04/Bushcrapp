import { cumulativeDistances } from "./geo";
import { computeProgress, makeRouteIndex } from "./progress";
import { poisAlong } from "./route-pois";
import type { Poi, TrackPoint } from "./types";

const M = 1 / 111195; // grados de latitud por metro
const north = (km: number, step = 100): TrackPoint[] =>
  Array.from({ length: (km * 1000) / step + 1 }, (_, i) => ({ lng: 0, lat: 42 + i * step * M, ele: 1000 + i * 10 }));
const hut = (id: string, lat: number, lng = 0): Poi => ({
  id, kind: "refugio", name: id, lng, lat, ele: null, source: { name: "t", url: "", date: null },
});
const lngM = (m: number) => (m * M) / Math.cos((42 * Math.PI) / 180);

test("refugio a 400 m entra, a 600 m no, y salen ordenados", () => {
  const t = north(10);
  const found = poisAlong(t, [hut("b", 42 + 6000 * M, lngM(400)), hut("lejos", 42 + 3000 * M, lngM(600)), hut("a", 42 + 2000 * M)]);
  expect(found.map((f) => f.poi.id)).toEqual(["a", "b"]);
  expect(Math.abs(found[1].alongM - 6000)).toBeLessThan(20);
});

test("a mitad de camino faltan 5 km y la mitad del desnivel", () => {
  const p = computeProgress(makeRouteIndex(north(10)), [], [0, 42 + 5000 * M], null);
  expect(Math.abs(p.remainingM - 5000)).toBeLessThan(20);
  expect(Math.abs(p.remainingAscentM! - 500)).toBeLessThan(15);
  expect(p.distanceToTrackM).toBeLessThan(1);
});

test("ida y vuelta: no salta de la ida a la vuelta", () => {
  const go = north(5);
  const idx = makeRouteIndex([...go, ...go.slice(0, -1).reverse()]);
  const at: [number, number] = [0, 42 + 1000 * M];
  const mem = (alongM: number) => ({ alongM, anchor: at });
  expect(Math.abs(computeProgress(idx, [], at, mem(900)).alongM - 1000)).toBeLessThan(20);
  expect(Math.abs(computeProgress(idx, [], at, mem(8900)).alongM - 9000)).toBeLessThan(20);
  expect(Math.abs(computeProgress(idx, [], at, null).alongM - 1000)).toBeLessThan(20);
});

test("ruta circular: al empezar no la da por terminada", () => {
  const s = 1000 * M;
  const pts = [[0, 0], [s, 0], [s, s], [0, s], [0, 0]].map(([x, y]) => ({ lng: x, lat: 42 + y, ele: 1000 }));
  expect(computeProgress(makeRouteIndex(pts), [], [0, 42], null).alongM).toBeLessThan(50);
});

test("siguiente refugio y desnivel hasta él; después del último, ninguno", () => {
  const t = north(10);
  const huts = poisAlong(t, [hut("r1", 42 + 3000 * M), hut("r2", 42 + 8000 * M)]);
  const idx = makeRouteIndex(t);
  const p = computeProgress(idx, huts, [0, 42 + 4000 * M], null);
  expect(p.nextHut!.poi.id).toBe("r2");
  expect(Math.abs(p.nextHut!.distanceM - 4000)).toBeLessThan(20);
  expect(Math.abs(p.nextHut!.ascentM! - 400)).toBeLessThan(15);
  expect(computeProgress(idx, huts, [0, 42 + 9000 * M], null).nextHut).toBeNull();
});

test("fuera del camino mide la distancia", () => {
  const p = computeProgress(makeRouteIndex(north(10)), [], [lngM(300), 42 + 5000 * M], { alongM: 5000, anchor: [0, 42 + 4990 * M] });
  expect(Math.abs(p.distanceToTrackM - 300)).toBeLessThan(5);
});

test("sin altitudes, el desnivel pendiente es null", () => {
  const t = north(2).map((p) => ({ ...p, ele: null }));
  expect(computeProgress(makeRouteIndex(t), [], [0, 42], null).remainingAscentM).toBeNull();
  expect(cumulativeDistances(t).length).toBe(t.length);
});

const walk = (idx: ReturnType<typeof makeRouteIndex>, metres: number[]) => {
  let memory = null as ReturnType<typeof computeProgress>["memory"] | null;
  let last = 0;
  for (const m of metres) {
    const p = computeProgress(idx, [], [0, 42 + m * M], memory);
    memory = p.memory;
    last = p.alongM;
  }
  return last;
};
const range = (a: number, b: number, step = 10) =>
  Array.from({ length: Math.floor(Math.abs(b - a) / step) + 1 }, (_, i) => a + Math.sign(b - a) * i * step);

test("ida y vuelta dándose la vuelta 60 m antes del final", () => {
  const go = north(5);
  const idx = makeRouteIndex([...go, ...go.slice(0, -1).reverse()]);
  expect(Math.abs(walk(idx, [...range(0, 4940), ...range(4930, 1000)]) - 9000)).toBeLessThan(30);
});

test("retroceder un poco no te manda a la vuelta", () => {
  const go = north(5);
  const idx = makeRouteIndex([...go, ...go.slice(0, -1).reverse()]);
  expect(Math.abs(walk(idx, [...range(0, 1500), ...range(1490, 1400)]) - 1400)).toBeLessThan(30);
});

test("15 km con un punto cada 5 m y 1500 refugios no bloquean la pantalla", () => {
  const t = north(15, 5);
  const many = Array.from({ length: 1500 }, (_, i) => hut(String(i), 42 + (i % 30) * 500 * M, lngM(i * 20)));
  const start = performance.now();
  expect(poisAlong(t, many).length).toBeGreaterThan(10);
  expect(performance.now() - start).toBeLessThan(1500);
});
