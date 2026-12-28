import type { Bounds, Poi } from "@/domain/types";
import { notifyChange } from "./changes";
import { get, getAll, write } from "./idb";

export const getPoi = async (id: string): Promise<Poi | null> => (await get<Poi>("pois", id)) ?? null;
export const getAllPois = (): Promise<Poi[]> => getAll<Poi>("pois");

export async function getPois([w, s, e, n]: Bounds): Promise<Poi[]> {
  return (await getAllPois()).filter((p) => p.lat >= s && p.lat <= n && p.lng >= w && p.lng <= e);
}

/** Cambia los puntos `oldIds` por los recién descargados, todo o nada. */
export async function replacePois(oldIds: string[], pois: Poi[]): Promise<void> {
  await write(["pois"], (store) => {
    for (const id of oldIds) store("pois").delete(id);
    for (const p of pois) store("pois").put(p, p.id);
  });
  notifyChange();
}
