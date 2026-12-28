import type { StyleSpecification } from "@maplibre/maplibre-gl-style-spec";

export const VECTOR_TILEJSON = "https://tiles.openfreemap.org/planet";
export const DEM_TILES = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png";
export const FONT_URL = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
export const FONTS = ["Noto Sans Regular", "Noto Sans Bold"] as const;
export const ATTRIBUTION = "OpenFreeMap © OpenMapTiles © OpenStreetMap · Relieve: Mapzen/AWS";

type TileSource = { url: string } | { tiles: string[]; minzoom: number; maxzoom: number };
/** De dónde lee el mapa lo descargado: archivos en el teléfono, la base de datos en el navegador. */
export type OfflineFiles = { vector: TileSource; dem: TileSource; glyphs: string };

const regular = ["Noto Sans Regular"];
const bold = ["Noto Sans Bold"];
const halo = { "text-halo-color": "rgba(255,255,255,0.9)", "text-halo-width": 1.4 };
const name: any = ["coalesce", ["get", "name:es"], ["get", "name:latin"], ["get", "name"]];
const cls = (...v: string[]): any => ["match", ["get", "class"], v, true, false];
const width = (...stops: number[]): any => ["interpolate", ["exponential", 1.4], ["zoom"], ...stops];

/**
 * Mapa de montaña. El mismo dibujo sirve con y sin conexión: solo cambia de dónde salen los datos.
 * No usa iconos, para no depender de más archivos sin cobertura.
 */
export function buildStyle(offline: OfflineFiles | null): StyleSpecification {
  const vector: any = offline
    ? { type: "vector", ...offline.vector }
    : { type: "vector", url: VECTOR_TILEJSON };
  const dem: any = offline
    ? { type: "raster-dem", ...offline.dem, tileSize: 256, encoding: "terrarium" }
    : { type: "raster-dem", tiles: [DEM_TILES], tileSize: 256, minzoom: 0, maxzoom: 12, encoding: "terrarium" };
  const v = (id: string, type: string, sourceLayer: string, rest: object): any => ({ id, type, source: "base", "source-layer": sourceLayer, ...rest });

  return {
    version: 8,
    glyphs: offline?.glyphs ?? FONT_URL,
    sources: { base: vector, dem },
    layers: [
      { id: "fondo", type: "background", paint: { "background-color": "#F1EFE6" } },
      v("roca", "fill", "landcover", { filter: cls("rock", "sand"), paint: { "fill-color": "#E3DED4" } }),
      v("prado", "fill", "landcover", { filter: cls("grass", "farmland"), paint: { "fill-color": "#E6EBCF" } }),
      v("bosque", "fill", "landcover", { filter: cls("wood"), paint: { "fill-color": "#C9DDB4" } }),
      v("humedal", "fill", "landcover", { filter: cls("wetland"), paint: { "fill-color": "#D5E6DC" } }),
      v("nieve", "fill", "landcover", { filter: cls("ice"), paint: { "fill-color": "#F7FBFD" } }),
      v("urbano", "fill", "landuse", { filter: cls("residential", "suburb", "neighbourhood"), paint: { "fill-color": "#E6DFD6" } }),
      {
        id: "relieve", type: "hillshade", source: "dem",
        paint: {
          "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 7, 0.35, 11, 0.5, 15, 0.4],
          "hillshade-shadow-color": "#4F4A3F", "hillshade-highlight-color": "#FFFFFF", "hillshade-accent-color": "#7C7462",
        },
      },
      v("agua", "fill", "water", { paint: { "fill-color": "#A6CDE8" } }),
      v("rios", "line", "waterway", { paint: { "line-color": "#74AFD8", "line-width": width(8, 0.4, 12, 1, 16, 3) } }),
      v("edificios", "fill", "building", { minzoom: 13, paint: { "fill-color": "#C9BFB3", "fill-outline-color": "#A3978A" } }),
      v("frontera", "line", "boundary", { filter: ["<=", ["get", "admin_level"], 4], paint: { "line-color": "#8C7A93", "line-width": 1.1, "line-dasharray": [5, 2, 1, 2] } }),
      v("carretera-borde", "line", "transportation", {
        filter: cls("motorway", "trunk", "primary", "secondary", "tertiary", "minor"), minzoom: 9,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#A89C8A", "line-width": width(9, 1.4, 13, 3.6, 16, 9) },
      }),
      v("carretera", "line", "transportation", {
        filter: cls("motorway", "trunk", "primary", "secondary", "tertiary", "minor"),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["match", ["get", "class"], ["motorway", "trunk"], "#F0B76A", ["primary", "secondary"], "#F8DC93", "#FFFFFF"],
          "line-width": width(6, 0.5, 9, 0.8, 13, 2.4, 16, 7),
        },
      }),
      v("pista", "line", "transportation", { filter: cls("track", "service"), minzoom: 11, paint: { "line-color": "#8B6B3F", "line-width": width(11, 0.6, 14, 1.6, 17, 3.4), "line-dasharray": [6, 1.5] } }),
      v("sendero-halo", "line", "transportation", { filter: cls("path"), minzoom: 12, paint: { "line-color": "rgba(255,255,255,0.75)", "line-width": width(12, 1.6, 14, 3, 17, 5) } }),
      v("sendero", "line", "transportation", { filter: cls("path"), minzoom: 11, paint: { "line-color": "#7A3B1D", "line-width": width(11, 0.6, 14, 1.4, 17, 2.6), "line-dasharray": [3, 1.6] } }),
      v("rio-nombre", "symbol", "waterway", { minzoom: 13, layout: { "symbol-placement": "line", "text-field": name, "text-font": regular, "text-size": 11 }, paint: { "text-color": "#2B6E9E", ...halo } }),
      v("lago-nombre", "symbol", "water_name", { minzoom: 11, layout: { "text-field": name, "text-font": regular, "text-size": 11, "text-max-width": 7 }, paint: { "text-color": "#2B6E9E", ...halo } }),
      v("cima-nombre", "symbol", "mountain_peak", {
        minzoom: 11,
        layout: {
          "text-field": ["format", "▲ ", {}, ["coalesce", name, ""], {}, ["case", ["has", "ele"], ["concat", "\n", ["to-string", ["get", "ele"]], " m"], ""], { "font-scale": 0.88 }],
          "text-font": regular, "text-size": 11.5, "text-max-width": 9, "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
        },
        paint: { "text-color": "#5A3B1C", ...halo },
      }),
      v("pueblo-nombre", "symbol", "place", {
        filter: cls("city", "town", "village", "hamlet"),
        layout: {
          "text-field": name, "text-font": ["case", cls("city", "town"), ["literal", bold], ["literal", regular]],
          "text-size": ["interpolate", ["linear"], ["zoom"], 7, ["match", ["get", "class"], "city", 13, "town", 11, 9], 14, ["match", ["get", "class"], "city", 20, "town", 17, 13]],
          "text-max-width": 8, "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
        },
        paint: { "text-color": "#1D2A2B", ...halo },
      }),
    ],
  } as StyleSpecification;
}
