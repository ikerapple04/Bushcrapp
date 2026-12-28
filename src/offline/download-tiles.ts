import type { Tile } from "./tiles";

export type FetchTile = (t: Tile, signal: AbortSignal) => Promise<Uint8Array | null>;
export type GotTile = { t: Tile; data: Uint8Array | null };
export const tileKey = (t: Tile) => `${t.z}/${t.x}/${t.y}`;

const PARALLEL = 6;
const BATCH = 24;
const TRIES = 3;

/** Descarga las teselas que no estén en `ready`. Si algo falla, lo ya guardado se conserva y se puede continuar después. */
export async function downloadTiles(
  ready: Set<string>,
  save: (batch: GotTile[]) => Promise<void>,
  tiles: Tile[],
  fetchTile: FetchTile,
  signal: AbortSignal,
  onProgress: (done: number, newBytes: number) => void,
  retryDelayMs = 1500,
): Promise<void> {
  const missing = tiles.filter((t) => !ready.has(tileKey(t)));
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
    const got: GotTile[] = [];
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
    await save(got);
    done += got.length;
    onProgress(done, got.reduce((sum, g) => sum + (g.data?.length ?? 0), 0));
    if (failure) throw failure;
  }
}
