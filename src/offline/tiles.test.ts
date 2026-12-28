import { corridorTiles, tileOf, tmsRow } from "./tiles";
import { decodeTerrarium, fillElevations } from "./elevation";

test("tesela conocida", () => {
  expect(tileOf(0, 42.5, 10)).toEqual({ z: 10, x: 512, y: 378 });
  expect(tmsRow({ z: 10, x: 512, y: 378 })).toBe(645);
});
test("el pasillo contiene la ruta con margen y no media provincia", () => {
  const track = Array.from({ length: 201 }, (_, i) => ({ lng: 0.001 * i, lat: 42.6 + 0.0005 * i, ele: null }));
  const tiles = corridorTiles(track, 8, 14);
  const keys = new Set(tiles.map((t) => `${t.z}/${t.x}/${t.y}`));
  expect(keys.size).toBe(tiles.length);
  for (const p of track) for (const [dx, dy] of [[0, 0], [0.012, 0], [-0.012, 0], [0, 0.0088], [0, -0.0088]]) {
    const t = tileOf(p.lng + dx, p.lat + dy, 14);
    expect(keys.has(`14/${t.x}/${t.y}`)).toBe(true);
  }
  expect(tiles.filter((t) => t.z === 14).length).toBeLessThan(80);
});
test("puntos muy separados no dejan huecos", () => {
  const tiles = corridorTiles([{ lng: 0, lat: 42.6, ele: null }, { lng: 0.5, lat: 42.6, ele: null }], 14, 14);
  const xs = new Set(tiles.map((t) => t.x));
  for (let x = tileOf(0, 42.6, 14).x; x <= tileOf(0.5, 42.6, 14).x; x++) expect(xs.has(x)).toBe(true);
});
test("altitud en formato terrarium", () => {
  expect(decodeTerrarium(140, 92, 128)).toBeCloseTo(3164.5, 1);
});
test("rellena solo las altitudes que faltan, y todo o nada si falla una tesela", async () => {
  const flat = { width: 256, height: 256, data: new Uint8Array(256 * 256 * 3).map((_, i) => [136, 0, 0][i % 3]), channels: 3 };
  const track = [{ lng: 0.1, lat: 42.6, ele: null }, { lng: 0.11, lat: 42.6, ele: null }];
  expect((await fillElevations(track, async () => flat))!.map((p) => p.ele)).toEqual([2048, 2048]);
  expect(await fillElevations(track, async () => null)).toBeNull();
});
