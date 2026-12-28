import type { Bounds, Poi } from "@/domain/types";
import { notifyChange } from "./changes";
import { getDb, inTransaction } from "./db";

type Row = { data: string };
const parse = (r: Row): Poi => JSON.parse(r.data);

export async function getPoi(id: string): Promise<Poi | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>("SELECT data FROM pois WHERE id = ?", [id]);
  return row && parse(row);
}

export async function getPois([w, s, e, n]: Bounds): Promise<Poi[]> {
  const db = await getDb();
  return (await db.getAllAsync<Row>("SELECT data FROM pois WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?", [s, n, w, e])).map(parse);
}

export async function getAllPois(): Promise<Poi[]> {
  const db = await getDb();
  return (await db.getAllAsync<Row>("SELECT data FROM pois")).map(parse);
}

/** Cambia los puntos `oldIds` por los recién descargados, todo o nada. */
export async function replacePois(oldIds: string[], pois: Poi[]): Promise<void> {
  await inTransaction(async (db) => {
    for (const id of oldIds) await db.runAsync("DELETE FROM pois WHERE id = ?", [id]);
    for (const p of pois) {
      await db.runAsync("INSERT OR REPLACE INTO pois (id, kind, lng, lat, data) VALUES (?, ?, ?, ?, ?)", [p.id, p.kind, p.lng, p.lat, JSON.stringify(p)]);
    }
  });
  notifyChange();
}
