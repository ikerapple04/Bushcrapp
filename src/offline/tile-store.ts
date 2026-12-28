import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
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

const key = (t: Tile) => `${t.z}/${t.x}/${t.y}`;

export async function readTile(db: SQLiteDatabase, t: Tile): Promise<Uint8Array | null> {
  const row = await db.getFirstAsync<{ tile_data: Uint8Array }>(
    "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ?",
    [t.z, t.x, tmsRow(t)],
  );
  return row?.tile_data ?? null;
}

export type FetchTile = (t: Tile, signal: AbortSignal) => Promise<Uint8Array | null>;

const PARALLEL = 6;
const BATCH = 24;
const TRIES = 3;

/** Descarga lo que falte. Si algo falla, lo ya guardado se conserva y se puede continuar después. */
export async function downloadMissing(
  db: SQLiteDatabase,
  tiles: Tile[],
  fetchTile: FetchTile,
  signal: AbortSignal,
  onProgress: (done: number, newBytes: number) => void,
  retryDelayMs = 1500,
): Promise<void> {
  const ready = new Set((await db.getAllAsync<{ clave: string }>("SELECT clave FROM hechas")).map((r) => r.clave));
  const missing = tiles.filter((t) => !ready.has(key(t)));
  let done = tiles.length - missing.length;
  onProgress(done, 0);

  const one = async (t: Tile) => {
    for (let attempt = 1; ; attempt++) {
      if (signal.aborted) throw new Error("cancelada");
      try {
        return { t, data: await fetchTile(t, signal) };
      } catch (e) {
        if (signal.aborted || attempt === TRIES) throw e;
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
      }
    }
  };

  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    const got: { t: Tile; data: Uint8Array | null }[] = [];
    let next = 0;
    let failure: unknown = null;
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        while (next < batch.length && !failure) {
          try {
            got.push(await one(batch[next++]));
          } catch (e) {
            failure = e ?? new Error("fallo");
          }
        }
      }),
    );
    await db.withTransactionAsync(async () => {
      for (const { t, data } of got) {
        if (data?.length) {
          await db.runAsync("INSERT OR REPLACE INTO tiles (zoom_level, tile_column, tile_row, tile_data) VALUES (?, ?, ?, ?)", [t.z, t.x, tmsRow(t), data]);
        }
        await db.runAsync("INSERT OR REPLACE INTO hechas (clave) VALUES (?)", [key(t)]);
      }
    });
    done += got.length;
    onProgress(done, got.reduce((sum, g) => sum + (g.data?.length ?? 0), 0));
    if (failure) throw failure;
  }
}
