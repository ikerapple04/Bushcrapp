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
  const data = overlayData(props);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const { offline, bounds } = latest.current;
    const m = new maplibre.Map({
      container: box.current as unknown as HTMLElement,
      style: buildStyle(offline) as maplibre.StyleSpecification,
      bounds, minZoom: minZoom(offline), maxZoom: MAX_ZOOM,
      fitBoundsOptions: { padding: { top: 50, right: 36, bottom: 36 + (latest.current.bottomInset ?? 0), left: 36 } },
      // Lo descargado no trae los créditos; en línea los pone el propio servidor de mapas.
      attributionControl: { compact: true, customAttribution: offline ? ATTRIBUTION : undefined },
    });
    map.current = m;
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

  useEffect(() => {
    if (ready) for (const [id, d] of Object.entries(data)) (map.current?.getSource(id) as maplibre.GeoJSONSource | undefined)?.setData(d);
  });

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
