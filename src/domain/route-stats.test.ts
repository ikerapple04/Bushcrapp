import { cumulativeDistances, distanceM } from "./geo";
import { climb, mideMinutes, routeStats } from "./route-stats";
import type { TrackPoint } from "./types";

const line = (eles: (number | null)[]): TrackPoint[] => eles.map((ele, i) => ({ lng: 0, lat: 42 + i * 0.01, ele }));

test("un grado de latitud son unos 111,2 km", () => {
  expect(Math.abs(distanceM([0, 42], [0, 43]) - 111195)).toBeLessThan(100);
});
test("distancias acumuladas empiezan en 0 y crecen", () => {
  const c = cumulativeDistances(line([null, null, null]));
  expect(c[0]).toBe(0);
  expect(c[2]).toBeCloseTo(2 * c[1], 0);
});
test("MIDE: 12 km, +900 y -900 son 5 h 15 min", () => {
  expect(mideMinutes(12000, 900, 900)).toBe(315);
});
test("el ruido menor de 5 m no suma desnivel", () => {
  expect(climb(line([1000, 1003, 1001, 1004, 1000]))).toEqual({ ascentM: 0, descentM: 0 });
});
test("subida y bajada reales sí suman", () => {
  expect(climb(line([1000, 1100, 1050]))).toEqual({ ascentM: 100, descentM: 50 });
});
test("subida muy tendida se acumula", () => {
  expect(climb(line(Array.from({ length: 101 }, (_, i) => 1000 + i)))!.ascentM).toBe(100);
});
test("sin todas las altitudes: distancia sí, desnivel y tiempo no", () => {
  const s = routeStats(line([1000, null, 1200]));
  expect(s.distanceM).toBeGreaterThan(2000);
  expect(s).toMatchObject({ ascentM: null, descentM: null, durationMin: null, minEle: null, maxEle: null });
});
