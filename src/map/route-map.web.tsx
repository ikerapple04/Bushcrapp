import * as maplibre from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { Image, View } from "react-native";
import { readMapFile, SCHEME } from "@/offline/route-map.web";
import { MAX_ZOOM, minZoom, overlayData, overlays, type RouteMapProps } from "./overlay";
import { pins } from "./pins";
import { ATTRIBUTION, buildStyle } from "./style";

maplibre.setWorkerUrl(`${process.env.EXPO_BASE_URL ?? ""}/maplibre-gl-worker.mjs`);
maplibre.addProtocol(SCHEME, async ({ url }) => {
  const data = await readMapFile(decodeURIComponent(url.slice(SCHEME.length + 3)));
  if (!data && !url.includes("://fuentes/")) throw new Error("Fuera del mapa descargado");
  return { data: data ? data.slice().buffer : new ArrayBuffer(0) };
});

/** Versión web, con MapLibre GL JS. En el teléfono se usa route-map.tsx. */
export function RouteMap(props: RouteMapProps) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const map = useRef<maplibre.Map | null>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const { offline, bounds } = latest.current;
    const m = new maplibre.Map({
      container: box.current as unknown as HTMLElement,
      style: buildStyle(offline) as maplibre.StyleSpecification,
      bounds, minZoom: minZoom(offline), maxZoom: MAX_ZOOM, dragRotate: false, touchPitch: false,
      fitBoundsOptions: { padding: { top: 50, right: 36, bottom: 36 + (latest.current.bottomInset ?? 0), left: 36 } },
      // Lo descargado no trae los créditos; en línea los pone el propio servidor de mapas.
      attributionControl: { compact: true, customAttribution: offline ? ATTRIBUTION : undefined },
    });
    map.current = m;
    // Fuera de lo descargado no hay mapa: es lo esperado y no hace falta anotarlo como fallo.
    m.on("error", ({ error }) => {
      if (error?.message && !error.message.includes("Fuera del mapa descargado")) console.warn(error.message);
    });
    // Sin querer es fácil girar el mapa con dos dedos y perder el norte.
    m.touchZoomRotate.disableRotation();
    if (matchMedia("(pointer: fine)").matches) {
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      m.addControl(new maplibre.ScaleControl(), "bottom-right");
    }
    m.on("load", async () => {
      await Promise.all(
        Object.entries(pins).map(async ([name, source]) => {
          const { data: image } = await m.loadImage(Image.resolveAssetSource?.(source)?.uri ?? (source as unknown as { uri: string }).uri ?? source);
          m.addImage(name, image);
        }),
      );
      for (const { source, layers } of overlays) {
        m.addSource(source, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        for (const l of layers) m.addLayer({ ...l, source } as maplibre.LayerSpecification);
      }
      setReady(true);
    });
    m.on("click", "puntos", (e) => latest.current.onPoiPress?.(e.features![0].properties.id));
    m.on("click", "ruta", (e) => latest.current.onLinePress?.(e.features![0].properties.id));
    m.on("moveend", (e) => {
      const b = m.getBounds();
      latest.current.onView?.({ bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: m.getZoom() }, !!(e as { originalEvent?: Event }).originalEvent);
    });
    return () => m.remove();
  }, []);

  // Cada capa por separado: con cada posición del GPS no hay que volver a enviar la ruta entera.
  const { lines, pois, position, guideTo } = props;
  const send = (id: keyof typeof overlayData, d: GeoJSON.FeatureCollection) =>
    void (map.current?.getSource(id) as maplibre.GeoJSONSource | undefined)?.setData(d);
  useEffect(() => {
    if (ready) send("rutas", overlayData.rutas(lines));
  }, [ready, lines]);
  useEffect(() => {
    if (ready) send("puntos", overlayData.puntos(pois));
  }, [ready, pois]);
  useEffect(() => {
    if (!ready) return;
    send("posicion", overlayData.posicion(position));
    send("guia", overlayData.guia(position, guideTo));
  }, [ready, position, guideTo]);

  // Los créditos del mapa son obligatorios: se suben para que no los tapen los botones.
  const { bottomInset = 0 } = props;
  useEffect(() => {
    const corner = (box.current as unknown as HTMLElement).querySelector<HTMLElement>(".maplibregl-ctrl-bottom-right");
    if (corner) corner.style.bottom = `${bottomInset}px`;
  }, [bottomInset, ready]);

  useImperativeHandle(props.ref, () => ({
    goTo: (center, zoom) => map.current?.easeTo({ center, zoom, duration: 300 }),
    fit: (b) => map.current?.fitBounds(b, { padding: 50, duration: 300 }),
  }));
  return <View ref={box} style={{ flex: 1 }} />;
}
