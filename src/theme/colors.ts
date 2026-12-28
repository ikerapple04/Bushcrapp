/** Colores de datos sobre el mapa: iguales en claro y oscuro porque el mapa siempre es claro. */
export const mapColors = {
  route: "#D11A73",
  routeCasing: "#FFFFFF",
  refugio: "#B3261E",
  agua: "#0B6BB5",
  cima: "#6B4423",
  mirador: "#6A3FA0",
  marca: "#B4530A",
  position: "#1565E0",
} as const;

const light = {
  background: "#F6F5F0",
  card: "#FFFFFF",
  text: "#1D2A2B",
  muted: "#5B6869",
  line: "#DDDDD3",
  accent: "#0F5C4D",
  onAccent: "#FFFFFF",
  accentSoft: "#DCEBE5",
  warning: "#8A4B00",
  warningSoft: "#FCEBD0",
  danger: "#A3201A",
  dangerSoft: "#FADFDC",
};
export type Theme = typeof light;
const dark: Theme = {
  background: "#11191A",
  card: "#1B2627",
  text: "#EDF1EE",
  muted: "#A3B1B0",
  line: "#314041",
  accent: "#6CC9B1",
  onAccent: "#06261F",
  accentSoft: "#1E3B35",
  warning: "#F3C27A",
  warningSoft: "#3D2E15",
  danger: "#FFB0A8",
  dangerSoft: "#46201D",
};
export const themes = { light, dark };
