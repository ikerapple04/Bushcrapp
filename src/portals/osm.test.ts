import { cumulativeDistances } from "@/domain/geo";
import { normalizePoi, routeSummaries, stitchRelation, type OsmElement } from "./osm";

const node = (tags: Record<string, string>, extra: Partial<OsmElement> = {}): OsmElement => ({
  type: "node", id: 1, lat: 42.6, lon: 0.1, timestamp: "2025-06-18T18:40:57Z", tags, ...extra,
});

test("refugio guardado con sus datos y su fuente", () => {
  const p = normalizePoi(node({ tourism: "alpine_hut", name: "Góriz", ele: "2200", capacity: "72", "contact:phone": "+34 974 34 12 01", website: "https://x.es" }))!;
  expect(p).toMatchObject({ id: "osm-node-1", kind: "refugio", name: "Góriz", ele: 2200 });
  expect(p.hut).toMatchObject({ guarded: true, capacity: 72, phone: "+34 974 34 12 01", website: "https://x.es", openingHours: null, notice: null });
  expect(p.source).toEqual({ name: "OpenStreetMap", url: "https://www.openstreetmap.org/node/1", date: "2025-06-18T18:40:57Z" });
});
test("refugios libres", () => {
  expect(normalizePoi(node({ tourism: "wilderness_hut" }))!.hut!.guarded).toBe(false);
  expect(normalizePoi(node({ amenity: "shelter", shelter_type: "basic_hut" }))!.hut!.guarded).toBe(false);
  expect(normalizePoi(node({ tourism: "wilderness_hut" }))!.name).toBeNull();
});
test("valores ilegibles son null, no inventados", () => {
  const p = normalizePoi(node({ tourism: "alpine_hut", capacity: "abc", ele: "2.140 m" }))!;
  expect(p.hut!.capacity).toBeNull();
  expect(p.ele).toBeNull();
});
test("potabilidad del agua", () => {
  const d = (t: Record<string, string>) => normalizePoi(node(t))!.water!.drinkable;
  expect(d({ natural: "spring" })).toBeNull();
  expect(d({ natural: "spring", drinking_water: "no" })).toBe(false);
  expect(d({ natural: "spring", drinking_water: "yes" })).toBe(true);
  expect(d({ amenity: "drinking_water" })).toBe(true);
  expect(d({ amenity: "drinking_water", drinking_water: "no" })).toBe(false);
});
test("cimas, miradores, vías con centro, y lo que no interesa", () => {
  expect(normalizePoi(node({ natural: "peak", name: "Aneto", ele: "3404" }))).toMatchObject({ kind: "cima", ele: 3404 });
  expect(normalizePoi(node({ tourism: "viewpoint" }))!.kind).toBe("mirador");
  expect(normalizePoi({ type: "way", id: 7, center: { lat: 42, lon: 1 }, tags: { tourism: "alpine_hut" } })).toMatchObject({ id: "osm-way-7", lat: 42, lng: 1 });
  expect(normalizePoi(node({ amenity: "shelter", shelter_type: "public_transport" }))).toBeNull();
  expect(normalizePoi({ type: "way", id: 7, tags: { tourism: "alpine_hut" } })).toBeNull();
});
test("un enlace que no es web no se guarda", () => {
  expect(normalizePoi(node({ tourism: "alpine_hut", website: "javascript:alert(1)" }))!.hut!.website).toBeNull();
  expect(normalizePoi(node({ tourism: "alpine_hut", website: "www.goriz.es" }))!.hut!.website).toBe("https://www.goriz.es");
});

const way = (pts: [number, number][], role = "") => ({ type: "way" as const, ref: 1, role, geometry: pts.map(([lon, lat]) => ({ lon, lat })) });
const rel = (members: OsmElement["members"]): OsmElement => ({ type: "relation", id: 9, tags: { name: "GR" }, members });

test("une tramos aunque vengan al revés", () => {
  const r = stitchRelation(rel([way([[0, 42], [0, 42.01]]), way([[0, 42.02], [0, 42.01]]), way([[0, 42.02], [0, 42.03]])]))!;
  expect(r.track.map((p) => p.lat)).toEqual([42, 42.01, 42.02, 42.03]);
  expect(r.incomplete).toBe(false);
});
test("orienta el primer tramo según el segundo", () => {
  expect(stitchRelation(rel([way([[0, 42.01], [0, 42]]), way([[0, 42.01], [0, 42.02]])]))!.track.map((p) => p.lat)).toEqual([42, 42.01, 42.02]);
});
test("con un hueco usa el tramo más largo y lo dice, sin línea recta inventada", () => {
  const r = stitchRelation(rel([way([[0, 42], [0, 42.01]]), way([[0, 42.5], [0, 42.51]]), way([[0, 42.51], [0, 42.53]])]))!;
  expect(r.incomplete).toBe(true);
  expect(r.track[0].lat).toBe(42.5);
  expect(cumulativeDistances(r.track).at(-1)!).toBeLessThan(4000);
});
test("tramos desordenados también se unen", () => {
  const r = stitchRelation(rel([way([[0, 42], [0, 42.01]]), way([[0, 42.02], [0, 42.03]]), way([[0, 42.01], [0, 42.02]])]))!;
  expect(r.incomplete).toBe(false);
  expect(r.track).toHaveLength(4);
});
test("ignora variantes y relaciones sin caminos", () => {
  expect(stitchRelation(rel([way([[0, 42], [0, 42.01]]), way([[0, 43], [0, 43.5]], "alternative")]))!.track).toHaveLength(2);
  expect(stitchRelation(rel([]))).toBeNull();
});
test("resumen de rutas encontradas", () => {
  const s = routeSummaries([
    { type: "relation", id: 5, tags: { name: "Lagos de Colomers", ref: "PR 1", distance: "12.5" }, bounds: { minlat: 42, minlon: 0, maxlat: 42.1, maxlon: 0.1 } },
    { type: "relation", id: 6, tags: {} },
  ]);
  expect(s).toHaveLength(1);
  expect(s[0]).toMatchObject({ portal: "osm", id: "5", name: "Lagos de Colomers", detail: "PR 1 · 12,5 km" });
});
test("refugio en ruinas, fuera de uso o de acceso privado: no se puede contar con él", () => {
  const hut = (tags: Record<string, string>) => normalizePoi({ type: "node", id: 1, lat: 42, lon: 0, tags: { tourism: "wilderness_hut", ...tags } })!.hut!;
  expect(hut({}).closed).toBe(false);
  expect(hut({ ruins: "yes" })).toMatchObject({ closed: true, notice: "En ruinas" });
  expect(hut({ disused: "yes" })).toMatchObject({ closed: true, notice: "Fuera de uso" });
  expect(hut({ access: "private" })).toMatchObject({ closed: true, notice: "Acceso privado" });
});
