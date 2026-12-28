import { FONT_URL } from "@/map/style";

export type MapStatus = {
  state: "ninguna" | "parcial" | "descargando" | "completa";
  done: number;
  total: number;
  bytes: number;
};
export const MIN_ZOOM = 8;
export const MAX_ZOOM = 14;
/** Latín, acentos, puntuación y el triángulo de las cimas. */
export const FONT_RANGES = ["0-255", "256-511", "512-767", "768-1023", "7680-7935", "8192-8447", "9472-9727"];
export const fontUrl = (font: string, range: string) => FONT_URL.replace("{fontstack}", encodeURIComponent(font)).replace("{range}", range);
export const FONTS_FAILED = "No se han podido descargar las letras del mapa";
