import type { Bounds } from "@/domain/types";
import { getDb } from "./db";

export type Settings = {
  contact: string;
  lastView: { bounds: Bounds; zoom: number };
  session: unknown;
};

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K] | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  return row ? JSON.parse(row.value) : null;
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K] | null): Promise<void> {
  const db = await getDb();
  if (value === null) await db.runAsync("DELETE FROM settings WHERE key = ?", [key]);
  else await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, JSON.stringify(value)]);
}
