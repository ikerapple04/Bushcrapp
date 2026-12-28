import { toMercator } from "@/domain/geo";
import { parseOuting, parseOutings } from "./camptocamp";

test("lista de salidas con recorrido", () => {
  const r = parseOutings({ total: 2, documents: [
    { document_id: 7, date_start: "2026-07-04", height_diff_up: 1200, locales: [{ lang: "es", title: "Aneto" }], geometry: { has_geom_detail: true } },
    { document_id: 8, locales: [{ title: "Sin track" }], geometry: { has_geom_detail: false } },
  ] });
  expect(r).toHaveLength(1);
  expect(r[0]).toMatchObject({ portal: "camptocamp", id: "7", name: "Aneto", detail: "4 jul 2026 · +1200 m" });
});
const doc = (coords: unknown, type = "LineString") => ({
  document_id: 7, date_start: "2026-07-04", locales: [{ title: "Aneto" }], geometry: { geom_detail: JSON.stringify({ type, coordinates: coords }) },
});
const m = (lng: number, lat: number, ...rest: number[]) => [...toMercator([lng, lat]), ...rest];
test("convierte coordenadas y altitudes", () => {
  const r = parseOuting(doc([m(0.6, 42.6, 2140, 1), m(0.61, 42.61, 2200, 2)]))!;
  expect(r.track[1].lng).toBeCloseTo(0.61, 6);
  expect(r.track[1].lat).toBeCloseTo(42.61, 6);
  expect(r.track[1].ele).toBe(2200);
  expect(r.source).toEqual({ name: "Camptocamp", url: "https://www.camptocamp.org/outings/7", date: "2026-07-04" });
});
test("multilínea, y altitudes todas a cero son desconocidas", () => {
  const r = parseOuting(doc([[m(0.6, 42.6, 0), m(0.61, 42.6, 0)], [m(0.62, 42.6, 0), m(0.63, 42.6, 0)]], "MultiLineString"))!;
  expect(r.track).toHaveLength(4);
  expect(r.track.every((p) => p.ele === null)).toBe(true);
});
test("sin recorrido devuelve null", () => {
  expect(parseOuting({ document_id: 1, geometry: {} })).toBeNull();
});
