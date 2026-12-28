import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS routes (
  id TEXT PRIMARY KEY, meta TEXT NOT NULL, track TEXT NOT NULL, saved_at TEXT NOT NULL,
  pois_at TEXT, pois_missing TEXT
);
CREATE TABLE IF NOT EXISTS maps (
  route_id TEXT PRIMARY KEY, dir TEXT NOT NULL, done INTEGER NOT NULL, total INTEGER NOT NULL,
  bytes INTEGER NOT NULL, complete INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pois (id TEXT PRIMARY KEY, kind TEXT NOT NULL, lng REAL NOT NULL, lat REAL NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pois_place ON pois (lat, lng);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

let opening: Promise<SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLiteDatabase> {
  opening ??= openDatabaseAsync("rutas.db").then(async (db) => {
    await db.execAsync(SCHEMA);
    return db;
  });
  // Si falla la apertura, el siguiente intento empieza de cero.
  opening.catch(() => (opening = null));
  return opening;
}

let queue: Promise<unknown> = Promise.resolve();
/** Las transacciones van en fila: comparten conexión y si no, se mezclarían. */
export function inTransaction(task: (db: SQLiteDatabase) => Promise<void>): Promise<void> {
  const run = queue.then(async () => {
    const db = await getDb();
    await db.withTransactionAsync(() => task(db));
  });
  queue = run.catch(() => {});
  return run;
}

const listeners = new Set<() => void>();
/** Avisa a las pantallas de que han cambiado los datos guardados. */
export function notifyChange() {
  listeners.forEach((l) => l());
}
export function onStorageChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
