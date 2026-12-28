const listeners = new Set<() => void>();
/** Avisa a las pantallas de que han cambiado los datos guardados. */
export function notifyChange() {
  listeners.forEach((l) => l());
}
export function onStorageChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
