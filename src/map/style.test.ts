import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { buildStyle, FONTS } from "./style";

const files = { vector: { url: "mbtiles:///data/r/base.mbtiles" }, dem: { url: "mbtiles:///data/r/relieve.mbtiles" }, glyphs: "file:///data/fuentes/{fontstack}/{range}.pbf" };
test.each([["con conexión", null], ["sin conexión", files]])("estilo válido %s", (_, offline) => {
  expect(validateStyleMin(buildStyle(offline)).map((e) => e.message)).toEqual([]);
});
test("sin conexión no queda ninguna dirección de internet", () => {
  expect(JSON.stringify(buildStyle(files))).not.toMatch(/https?:/);
  expect(buildStyle(files).sources).toMatchObject({ dem: { encoding: "terrarium", url: "mbtiles:///data/r/relieve.mbtiles" } });
});
test("solo usa las fuentes que se descargan", () => {
  const used = JSON.stringify(buildStyle(null)).match(/Noto Sans \w+/g)!;
  expect(new Set(used)).toEqual(new Set(FONTS));
});
