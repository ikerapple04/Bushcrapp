const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const NO_DATA = "Sin datos";

export function formatKm(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}
export function formatM(m: number | null | undefined): string {
  if (m === null || m === undefined) return NO_DATA;
  return `${Math.round(m).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} m`;
}
export function formatDuration(min: number | null): string {
  if (min === null) return NO_DATA;
  const r = Math.round(min / 5) * 5;
  return r < 60 ? `${r} min` : `${Math.floor(r / 60)} h${r % 60 ? ` ${r % 60} min` : ""}`;
}
/** De «2026-07-04…» a «4 jul 2026», sin depender de la zona horaria. */
export function formatDate(iso: string | null): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : null;
}
export function formatMB(bytes: number): string {
  return `${(bytes / 1e6).toFixed(1).replace(".", ",")} MB`;
}
