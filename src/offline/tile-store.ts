import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { downloadTiles, tileKey, type FetchTile, type GotTile } from "./download-tiles";
import { tmsRow, type Tile } from "./tiles";

/** Un archivo MBTiles. La tabla `hechas` recuerda también las teselas vacías, para poder reanudar. */
export async function openTileStore(dir: string, file: string, metadata: Record<string, string>): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(file, { useNewConnection: true }, dir);
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS metadata (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB,
      PRIMARY KEY (zoom_level, tile_column, tile_row));
    CREATE TABLE IF NOT EXISTS hechas (clave TEXT PRIMARY KEY);
  `);
  for (const [name, value] of Object.entries(metadata)) {
    await db.runAsync("INSERT OR REPLACE INTO metadata (name, value) VALUES (?, ?)", [name, value]);
  }
  return db;
}

export async function readTile(db: SQLiteDatabase, t: Tile): Promise<Uint8Array | null> {
  const row = await db.getFirstAsync<{ tile_data: Uint8Array }>(
    "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ?",
    [t.z, t.x, tmsRow(t)],
  );
  return row?.tile_data ?? null;
}

/** Completa el archivo con las teselas que le falten. */
export async function downloadMissing(
  db: SQLiteDatabase,
  tiles: Tile[],
  fetchTile: FetchTile,
  signal: AbortSignal,
  onProgress: (done: number, newBytes: number) => void,
  retryDelayMs?: number,
): Promise<void> {
  const ready = new Set((await db.getAllAsync<{ clave: string }>("SELECT clave FROM hechas")).map((r) => r.clave));
  const save = (batch: GotTile[]) =>
    db.withTransactionAsync(async () => {
      for (const { t, data } of batch) {
        if (data?.length) {
          await db.runAsync("INSERT OR REPLACE INTO tiles (zoom_level, tile_column, tile_row, tile_data) VALUES (?, ?, ?, ?)", [t.z, t.x, tmsRow(t), data]);
        }
        await db.runAsync("INSERT OR REPLACE INTO hechas (clave) VALUES (?)", [tileKey(t)]);
      }
    });
  await downloadTiles(ready, save, tiles, fetchTile, signal, onProgress, retryDelayMs);
}
