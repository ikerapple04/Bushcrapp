import { Camera, GeoJSONSource, Images, Layer, Map, type CameraRef, type LayerProps } from "@maplibre/maplibre-react-native";
import { useImperativeHandle, useMemo, useRef } from "react";
import { MAX_ZOOM, minZoom, overlayData, overlays, type RouteMapProps } from "./overlay";
import { pins } from "./pins";
import { buildStyle } from "./style";

export function RouteMap(props: RouteMapProps) {
  const { offline, bounds, bottomInset = 0, onPoiPress, onLinePress, onView, ref } = props;
  const camera = useRef<CameraRef>(null);
  const style = useMemo(() => buildStyle(offline), [offline]);
  const { lines, pois, position, guideTo } = props;
  const data = {
    rutas: overlayData.rutas(lines),
    guia: overlayData.guia(position, guideTo),
    puntos: overlayData.puntos(pois),
    posicion: overlayData.posicion(position),
  };

  useImperativeHandle(ref, () => ({
    goTo: (center, zoom) => camera.current?.easeTo({ center, zoom, duration: 500 }),
    fit: (b) => camera.current?.fitBounds(b, { padding: { top: 60, right: 40, bottom: 60 + bottomInset, left: 40 }, duration: 500 }),
  }));
  const press: Record<string, ((id: string) => void) | undefined> = { puntos: onPoiPress, rutas: onLinePress };

  return (
    <Map
      style={{ flex: 1 }}
      mapStyle={style}
      logo={false}
      touchPitch={false}
      compass
      compassPosition={{ top: 12, right: 12 }}
      scaleBar
      scaleBarPosition={{ top: 12, left: 12 }}
      attributionPosition={{ bottom: 8 + bottomInset, left: 8 }}
      onRegionDidChange={({ nativeEvent: v }) => onView?.({ bounds: v.bounds, zoom: v.zoom }, v.userInteraction)}
    >
      <Images images={pins} />
      <Camera
        ref={camera}
        minZoom={minZoom(offline)}
        maxZoom={MAX_ZOOM}
        initialViewState={{ bounds, padding: { top: 50, right: 36, bottom: 36 + bottomInset, left: 36 } }}
      />
      {overlays.map(({ source, layers }) => {
        const onPress = press[source];
        return (
          <GeoJSONSource
            key={source}
            id={source}
            data={data[source as keyof typeof data]}
            hitbox={{ top: 16, right: 16, bottom: 16, left: 16 }}
            onPress={onPress && (({ nativeEvent }) => {
              const id = nativeEvent.features[0]?.properties?.id;
              if (id) onPress(id);
            })}
          >
            {layers.map((l) => (
              <Layer key={l.id} {...(l as LayerProps)} />
            ))}
          </GeoJSONSource>
        );
      })}
    </Map>
  );
}
