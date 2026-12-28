/** «datos»: rutas y puntos. «mapas»: descargas, que cambian varias veces por segundo. */
export type Change = "datos" | "mapas";
const listeners = new Set<(change: Change) => void>();
/** Avisa a las pantallas de que han cambiado los datos guardados. */
export function notifyChange(change: Change = "datos") {
  listeners.forEach((l) => l(change));
}
export function onStorageChange(listener: (change: Change) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
