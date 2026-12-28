import type { LayerSpecification } from "@maplibre/maplibre-gl-style-spec";
import type { Bounds, LngLat, Poi } from "@/domain/types";
import { mapColors } from "@/theme/colors";
import type { OfflineFiles } from "./style";

export type MapLine = { id: string; coordinates: LngLat[] };
export type MapHandle = {
  /** Centra el mapa en un punto. */
  goTo(center: LngLat, zoom?: number): void;
  fit(bounds: Bounds): void;
};
export type RouteMapProps = {
  offline: OfflineFiles | null;
  /** Encuadre al abrir. */
  bounds: Bounds;
  lines: MapLine[];
  pois: Poi[];
  position?: { lngLat: LngLat; accuracyM: number | null } | null;
  /** Punto del camino más cercano; dibuja una guía hacia él cuando te has salido. */
  guideTo?: LngLat | null;
  bottomInset?: number;
  onPoiPress?: (id: string) => void;
  onLinePress?: (id: string) => void;
  onView?: (view: { bounds: Bounds; zoom: number }, byUser: boolean) => void;
  ref?: React.Ref<MapHandle>;
};

type Overlay = { source: string; layers: Omit<LayerSpecification, "source">[] };

/** Lo que se dibuja encima del mapa, igual en el teléfono y en el navegador. */
export const overlays: Overlay[] = [
  {
    source: "rutas",
    layers: [
      { id: "ruta-borde", type: "line", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": mapColors.routeCasing, "line-width": 8, "line-opacity": 0.9 } },
      { id: "ruta", type: "line", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": mapColors.route, "line-width": 4.5 } },
    ] as Overlay["layers"],
  },
  {
    source: "guia",
    layers: [{ id: "guia", type: "line", paint: { "line-color": "#A3201A", "line-width": 3, "line-dasharray": [1.5, 1.5] } }] as Overlay["layers"],
  },
  {
    source: "puntos",
    layers: [
      {
        id: "puntos", type: "symbol",
        layout: {
          "icon-image": ["get", "kind"],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 8, 0.6, 12, 0.85, 15, 1.1],
          "icon-allow-overlap": ["step", ["zoom"], false, 12, true],
          "symbol-sort-key": ["match", ["get", "kind"], "refugio", 0, "agua", 1, 2],
          "text-field": ["step", ["zoom"], "", 12, ["case", ["==", ["get", "kind"], "refugio"], ["get", "name"], ""]],
          "text-font": ["Noto Sans Bold"], "text-size": 12, "text-offset": [0, 1.3], "text-anchor": "top", "text-optional": true, "text-max-width": 9,
        },
        paint: { "text-color": mapColors.refugio, "text-halo-color": "#FFFFFF", "text-halo-width": 1.6 },
      },
    ] as unknown as Overlay["layers"],
  },
  {
    source: "posicion",
    layers: [
      { id: "posicion-borde", type: "circle", paint: { "circle-radius": 11, "circle-color": "#FFFFFF" } },
      { id: "posicion", type: "circle", paint: { "circle-radius": 8, "circle-color": ["case", ["get", "buena"], mapColors.position, "#7A8587"] } },
    ] as Overlay["layers"],
  },
];

const collection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });
const line = (coordinates: LngLat[], properties = {}): GeoJSON.Feature => ({ type: "Feature", properties, geometry: { type: "LineString", coordinates } });
const point = (coordinates: LngLat, properties = {}): GeoJSON.Feature => ({ type: "Feature", properties, geometry: { type: "Point", coordinates } });

export const overlayData = {
  rutas: (lines: MapLine[]) => collection(lines.map((l) => line(l.coordinates, { id: l.id }))),
  guia: (position: RouteMapProps["position"], guideTo: RouteMapProps["guideTo"]) => collection(position && guideTo ? [line([position.lngLat, guideTo])] : []),
  puntos: (pois: Poi[]) => collection(pois.map((p) => point([p.lng, p.lat], { id: p.id, kind: p.kind, name: p.name ?? "" }))),
  posicion: (position: RouteMapProps["position"]) =>
    collection(position ? [point(position.lngLat, { buena: position.accuracyM !== null && position.accuracyM <= 50 })] : []),
};

/** Sin conexión solo hay mapa a partir de este nivel. */
export const minZoom = (offline: OfflineFiles | null) => (offline ? 8 : 4);
export const MAX_ZOOM = 17.5;
