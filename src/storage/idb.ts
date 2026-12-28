/** Base de datos del navegador (IndexedDB). Solo la usa la versión web. */
const STORES = ["routes", "tracks", "pois", "settings", "maps", "files"] as const;
export type Store = (typeof STORES)[number];

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("rutas-montana", 1);
    req.onupgradeneeded = () => STORES.forEach((s) => req.result.createObjectStore(s));
    req.onsuccess = () => {
      // Safari puede cerrar la conexión con la web en segundo plano: la próxima vez se abre otra.
      req.result.onclose = () => (opening = null);
      req.result.onversionchange = () => (req.result.close(), (opening = null));
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
  opening.catch(() => (opening = null));
  return opening;
}

async function begin(stores: Store[], mode: IDBTransactionMode): Promise<IDBTransaction> {
  try {
    return (await open()).transaction(stores, mode);
  } catch {
    opening = null;
    return (await open()).transaction(stores, mode);
  }
}

async function read<T>(store: Store, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = await begin([store], "readonly");
  return new Promise((resolve, reject) => {
    const req = ask(tx.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const get = <T>(store: Store, key: string): Promise<T | undefined> => read(store, (s) => s.get(key));
export const getAll = <T>(store: Store): Promise<T[]> => read(store, (s) => s.getAll());
export const under = (prefix: string) => IDBKeyRange.bound(prefix, `${prefix}\uffff`);
export const keysUnder = async (store: Store, prefix: string) => (await read(store, (s) => s.getAllKeys(under(prefix)))) as string[];

/** Cambia datos todo o nada. `task` no puede esperar a nada que no sea la propia base de datos. */
export async function write(stores: Store[], task: (store: (name: Store) => IDBObjectStore) => void): Promise<void> {
  const tx = await begin(stores, "readwrite");
  return new Promise((resolve, reject) => {
    const failed = () =>
      reject(tx.error?.name === "QuotaExceededError" ? new Error("No queda espacio en este dispositivo para guardarlo.") : (tx.error ?? new Error("No se ha podido guardar.")));
    tx.oncomplete = () => resolve();
    tx.onabort = failed;
    tx.onerror = failed;
    task((name) => tx.objectStore(name));
  });
}

/** Lee y cambia un dato sin que nadie lo modifique en medio. */
export const update = <T>(store: Store, key: string, change: (old: T | undefined) => T | undefined) =>
  write([store], (s) => {
    const req = s(store).get(key);
    req.onsuccess = () => {
      const next = change(req.result);
      if (next !== undefined) s(store).put(next, key);
    };
  });
