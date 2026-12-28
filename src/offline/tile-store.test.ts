import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { downloadMissing, openTileStore, readTile } from "./tile-store";
import { corridorTiles } from "./tiles";

jest.mock("expo-sqlite", () => require("@/testing/sqlite-mock"));

const track = [{ lng: 0.6, lat: 42.6, ele: null }, { lng: 0.65, lat: 42.65, ele: null }];
const tiles = corridorTiles(track, 10, 14);
const signal = new AbortController().signal;
let dir: string;
beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), "teselas-"))));
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

test("guarda las teselas y las lee, con fila invertida", async () => {
  const db = await openTileStore(dir, "a.mbtiles", { format: "pbf", minzoom: "10" });
  await downloadMissing(db, tiles, async (t) => new Uint8Array([t.z, t.x % 256]), signal, () => {}, 0);
  expect([...(await readTile(db, tiles[3]))!]).toEqual([tiles[3].z, tiles[3].x % 256]);
  const row = await db.getFirstAsync<any>("SELECT * FROM tiles WHERE zoom_level = 10");
  expect(row.tile_row).toBeGreaterThan(512);
  expect(await db.getFirstAsync("SELECT value FROM metadata WHERE name = 'format'")).toEqual({ value: "pbf" });
});

test("se corta y continúa sin repetir lo ya descargado", async () => {
  const db = await openTileStore(dir, "a.mbtiles", {});
  let calls = 0;
  await expect(
    downloadMissing(db, tiles, async () => { if (++calls > 30) throw new Error("sin red"); return new Uint8Array([1]); }, signal, () => {}, 0),
  ).rejects.toThrow("sin red");
  await db.closeAsync();

  const again = await openTileStore(dir, "a.mbtiles", {});
  const { n } = (await again.getFirstAsync<{ n: number }>("SELECT count(*) n FROM hechas"))!;
  expect(n).toBeGreaterThan(20);
  let second = 0;
  let last = 0;
  await downloadMissing(again, tiles, async () => { second++; return new Uint8Array([1]); }, signal, (d) => (last = d), 0);
  expect(second).toBe(tiles.length - n);
  expect(last).toBe(tiles.length);
});

test("una tesela vacía cuenta como hecha y no deja datos", async () => {
  const db = await openTileStore(dir, "a.mbtiles", {});
  await downloadMissing(db, tiles.slice(0, 2), async () => null, signal, () => {}, 0);
  expect(await readTile(db, tiles[0])).toBeNull();
  await downloadMissing(db, tiles.slice(0, 2), async () => { throw new Error("no debería pedirla"); }, signal, () => {}, 0);
});

test("cancelar para", async () => {
  const db = await openTileStore(dir, "a.mbtiles", {});
  const abort = new AbortController();
  await expect(downloadMissing(db, tiles, async () => { abort.abort(); return new Uint8Array([1]); }, abort.signal, () => {}, 0)).rejects.toThrow("cancelada");
});
