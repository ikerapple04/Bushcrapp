import type { Poi } from "@/domain/types";
import { mergeHuts, parseRefuges } from "./refuges-info";

const feature = (properties: object, id = 10) => ({ type: "Feature", id, geometry: { type: "Point", coordinates: [0.1, 42.6] }, properties });
const base = {
  nom: "Cabane d'Ansabère", type: { id: 7, valeur: "cabane non gardée", icone: "x" }, coord: { alt: 1560 }, places: 8,
  etat: { valeur: "" }, date: { derniere_modif: "2026-08-01 10:00:00" }, lien: "https://www.refuges.info/point/10/",
};
test("cabaña libre", () => {
  const [p] = parseRefuges({ features: [feature(base)] });
  expect(p).toMatchObject({ id: "refuges-10", kind: "refugio", name: "Cabane d'Ansabère", ele: 1560, lng: 0.1, lat: 42.6 });
  expect(p.hut).toMatchObject({ guarded: false, capacity: 8, notice: null });
  expect(p.source).toMatchObject({ name: "Refuges.info", url: "https://www.refuges.info/point/10/" });
  expect(p.source.date).toContain("2026-08-01");
});
test("refugio guardado, estado y plazas sin informar", () => {
  const [p] = parseRefuges({ features: [feature({ ...base, type: { id: 10, valeur: "refuge gardé" }, places: 0, etat: { valeur: "Fermée" } })] });
  expect(p.hut).toMatchObject({ guarded: true, capacity: null, notice: "Fermée" });
});
test("cerrado, destruido o con llave: no se puede contar con él", () => {
  const hut = (id: string, valeur: string) => parseRefuges({ features: [feature({ ...base, etat: { id, valeur } })] })[0].hut;
  expect(hut("ouverture", "")).toMatchObject({ closed: false, notice: null });
  expect(hut("fermeture", "Fermée")).toMatchObject({ closed: true, notice: "Cerrado" });
  expect(hut("detruit", "Détruite")).toMatchObject({ closed: true, notice: "Destruido" });
  expect(hut("cle_a_recuperer", "Clé à récupérer")).toMatchObject({ closed: true, notice: "Clé à récupérer" });
});
test("si un portal lo da por cerrado, manda ese aviso", () => {
  const osm: Poi = {
    id: "osm-node-1", kind: "refugio", name: "A", lng: 0.1, lat: 42.6, ele: null, source: { name: "OpenStreetMap", url: "u", date: null },
    hut: { guarded: true, capacity: 5, phone: null, website: null, openingHours: null, notice: null, closed: false },
  };
  const [p] = mergeHuts([osm], parseRefuges({ features: [feature({ ...base, etat: { id: "detruit", valeur: "Détruite" } })] }));
  expect(p.hut).toMatchObject({ closed: true, notice: "Destruido" });
});
test("respuestas raras no rompen", () => {
  expect(parseRefuges({ features: [feature({}), { geometry: null }] } as never)).toHaveLength(1);
  expect(parseRefuges("Erreur" as never)).toEqual([]);
});
test("el mismo refugio en dos portales sale una vez con las dos fuentes", () => {
  const osm: Poi = {
    id: "osm-node-1", kind: "refugio", name: null, lng: 0.1005, lat: 42.6, ele: null, source: { name: "OpenStreetMap", url: "u", date: null },
    hut: { guarded: null, capacity: null, phone: "123", website: null, openingHours: null, notice: null, closed: false },
  };
  const far = { ...osm, id: "osm-node-2", lat: 42.7 };
  const out = mergeHuts([osm, far], parseRefuges({ features: [feature(base)] }));
  expect(out).toHaveLength(2);
  expect(out[0]).toMatchObject({ id: "osm-node-1", name: "Cabane d'Ansabère", ele: 1560, hut: { phone: "123", capacity: 8, guarded: false } });
  expect(out[0].otherSources!.map((s) => s.name)).toEqual(["Refuges.info"]);
});
