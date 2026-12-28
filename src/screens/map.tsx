import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { errorText } from "@/components/ask";
import { Icon } from "@/components/icon";
import { PlaceSearch } from "@/components/place-search";
import { Button, Chip, Notice, Text } from "@/components/ui";
import type { Bounds, LngLat, PoiKind } from "@/domain/types";
import { useOnline } from "@/hooks/use-online";
import { useSession } from "@/hooks/use-session";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { useWide } from "@/hooks/use-wide";
import type { MapHandle } from "@/map/overlay";
import { RouteMap } from "@/map/route-map";
import { getAllOfflineFiles } from "@/offline/route-map";
import { refreshZonePois } from "@/services/library";
import { getAllPois } from "@/storage/pois";
import { listRoutes } from "@/storage/routes";
import { getSetting, setSetting } from "@/storage/settings";

const PYRENEES: Bounds = [-0.9, 42.3, 1.7, 43.0];
/** Por debajo de este nivel la zona es demasiado grande para pedirla de una vez. */
const MIN_ZONE_ZOOM = 9.5;
const KINDS: [PoiKind, string][] = [["refugio", "Refugios"], ["agua", "Agua"], ["mirador", "Miradores"], ["cima", "Cimas"], ["marca", "Puntos de mis rutas"]];

export function MapScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const map = useRef<MapHandle>(null);
  const session = useSession();
  const routes = useStored(listRoutes);
  const pois = useStored(getAllPois);
  const start = useStored(async () => ({ view: await getSetting("lastView") }));
  const online = useOnline();
  const saved = useStored(getAllOfflineFiles, "", "mapas");
  const [view, setView] = useState<{ bounds: Bounds; zoom: number } | null>(null);
  const [shown, setShown] = useState<PoiKind[]>(["refugio", "agua", "mirador", "marca"]);
  const [me, setMe] = useState<{ lngLat: LngLat; accuracyM: number | null } | null>(null);
  const [busy, setBusy] = useState<"zona" | "yo" | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: "warning" | "ok" } | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 7000);
    return () => clearTimeout(timer);
  }, [message]);

  // Mapa y capas no cambian con cada mensaje: así no se vuelven a enviar.
  const lines = useMemo(() => (routes ?? []).map((r) => ({ id: r.id, coordinates: r.preview })), [routes]);
  const visible = useMemo(() => (pois ?? []).filter((p) => shown.includes(p.kind)), [pois, shown]);

  if (!start || saved === undefined) return <View style={{ flex: 1, backgroundColor: t.background }} />;

  const findHere = async () => {
    // El mapa no siempre avisa de su posición hasta que se mueve.
    const zone = view ?? start.view;
    if (!zone || zone.zoom < MIN_ZONE_ZOOM) return setMessage({ text: "Acerca más el mapa para buscar en una zona concreta.", tone: "warning" });
    setBusy("zona");
    try {
      const { count, missing } = await refreshZonePois(zone.bounds);
      setMessage(
        missing
          ? { text: `${count} puntos guardados. ${missing} no ha respondido: puede faltar algún refugio.`, tone: "warning" }
          : { text: count ? `${count} puntos guardados en esta zona.` : "No hay puntos registrados en esta zona.", tone: "ok" },
      );
    } catch (e) {
      setMessage({ text: errorText(e), tone: "warning" });
    }
    setBusy(null);
  };

  const findMe = async () => {
    setBusy("yo");
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) setMessage({ text: "Sin permiso de ubicación no se puede mostrar dónde estás.", tone: "warning" });
      else {
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const lngLat: LngLat = [coords.longitude, coords.latitude];
        setMe({ lngLat, accuracyM: coords.accuracy });
        map.current?.goTo(lngLat, 13);
      }
    } catch {
      setMessage({ text: "No se ha podido obtener tu posición. Comprueba que el GPS está encendido.", tone: "warning" });
    }
    setBusy(null);
  };

  const offline = online ? null : saved;
  const kinds = KINDS.filter(([k]) => k !== "marca" || pois?.some((p) => p.kind === "marca"));
  const current = session && routes?.find((r) => r.id === session.routeId);
  return (
    <View style={{ flex: 1 }}>
      <RouteMap
        ref={map}
        key={offline ? "sin-conexion" : "en-linea"}
        offline={offline}
        bounds={view?.bounds ?? start.view?.bounds ?? PYRENEES}
        lines={lines}
        pois={visible}
        position={me}
        bottomInset={wide ? 0 : 76}
        onPoiPress={(id) => router.push({ pathname: "/punto/[id]", params: { id } })}
        onLinePress={(id) => router.push({ pathname: "/ruta/[id]", params: { id } })}
        onView={(v) => {
          setView(v);
          void setSetting("lastView", v);
        }}
      />
      <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 10, left: 0, right: 0, maxWidth: 560, gap: 10 }}>
        <View style={{ paddingHorizontal: 14 }}>
          {online ? (
            <PlaceSearch onPick={(p) => (p.bounds ? map.current?.fit(p.bounds) : map.current?.goTo(p.center, 14))} />
          ) : (
            <Notice>{saved ? "Sin conexión: solo se ve el mapa junto a las rutas descargadas." : "Sin conexión: no se puede ver el mapa. Las rutas que descargues sí lo tendrán."}</Notice>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
          {kinds.map(([k, label]) => (
            <Chip
              key={k}
              label={label}
              selected={shown.includes(k)}
              onPress={() => setShown((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))}
            />
          ))}
        </ScrollView>
        <View style={{ paddingHorizontal: 14, gap: 10 }}>
          {current && (
            <Pressable accessibilityRole="button" onPress={() => router.push("/navegar")} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 12, backgroundColor: t.accent }}>
              <Icon name="walk" color={t.onAccent} />
              <Text kind="heading" color={t.onAccent} numberOfLines={1} style={{ flex: 1 }}>{`En marcha: ${current.name}`}</Text>
              <Icon name="chevron" color={t.onAccent} />
            </Pressable>
          )}
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
        </View>
      </View>
      <View style={{ position: "absolute", bottom: 14, left: 14, right: 14, maxWidth: 460, flexDirection: "row", gap: 10 }}>
        <Button style={{ flex: 1 }} label="Buscar refugios y agua aquí" icon="download" busy={busy === "zona"} onPress={findHere} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mi posición"
          disabled={busy === "yo"}
          onPress={findMe}
          style={{ width: 50, height: 50, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: t.card, opacity: busy === "yo" ? 0.5 : 1 }}
        >
          <Icon name="locate" color={t.accent} />
        </Pressable>
      </View>
    </View>
  );
}
