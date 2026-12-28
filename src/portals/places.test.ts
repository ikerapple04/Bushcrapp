import { parsePlaces } from "./places";

const benasque = { osm_type: "relation", osm_id: 348023, lat: "42.6052663", lon: "0.5237318", name: "Benasque", display_name: "Benasque, Ribagorza, Huesca, Aragón, España", boundingbox: ["42.5408136", "42.7055439", "0.4312925", "0.7017706"] };

test("un pueblo trae su encuadre: oeste, sur, este, norte", () => {
  expect(parsePlaces([benasque])).toEqual([{ id: "relation-348023", name: "Benasque", detail: "Ribagorza, Huesca, Aragón", center: [0.5237318, 42.6052663], bounds: [0.4312925, 42.5408136, 0.7017706, 42.7055439] }]);
});
test("una cima es un punto, sin encuadre", () => {
  expect(parsePlaces([{ ...benasque, boundingbox: ["42.60", "42.6001", "0.52", "0.5201"] }])[0].bounds).toBeNull();
});
test("una respuesta rara no rompe nada", () => {
  expect(parsePlaces({ error: "x" })).toEqual([]);
  expect(parsePlaces([{ lat: "x" }, null])).toEqual([]);
});
