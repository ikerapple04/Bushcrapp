import { useScreenOn } from "@/hooks/use-screen-on";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, Linking, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask, errorText } from "@/components/ask";
import { Icon } from "@/components/icon";
import { poiSummary, poiTitle } from "@/components/poi-label";
import { Profile } from "@/components/profile";
import { Button, Notice, Row, Text } from "@/components/ui";
import { formatDate, formatDuration, formatKm, formatM, formatMB, NO_DATA } from "@/domain/format";
import { boundsOf } from "@/domain/geo";
import { poisAlong } from "@/domain/route-pois";
import { useSession } from "@/hooks/use-session";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { useWide } from "@/hooks/use-wide";
import { pins } from "@/map/pins";
import { RouteMap } from "@/map/route-map";
import { startRoute, type StartResult } from "@/navigation/tracker";
import { deleteRouteMap, getMapStatus, getOfflineFiles, stopDownload, type MapStatus } from "@/offline/route-map";
import { downloadForOffline, refreshRoutePois, removeRoute, reverseRoute } from "@/services/library";
import { shareGpx } from "@/services/share-gpx";
import { getPois } from "@/storage/pois";
import { getRoute, type SavedRoute } from "@/storage/routes";

export const startProblem: Record<Exclude<StartResult, "ok" | "cancelada">, string> = {
  "sin-permiso": process.env.EXPO_OS === "web" ? "Sin permiso de ubicación no se puede seguir la ruta. Actívalo para esta web en los ajustes del navegador." : "Sin permiso de ubicación no se puede seguir la ruta. Actívalo en los ajustes del teléfono.",
  "sin-precision": "Has dado solo la ubicación aproximada. Para seguir un sendero hace falta la precisa: actívala en los ajustes del teléfono.",
  "gps-apagado": "El GPS está apagado. Enciéndelo y vuelve a empezar.",
  error: "No se ha podido poner en marcha el GPS. Prueba otra vez.",
};

async function load(id: string) {
  const route = await getRoute(id);
  if (!route) return null;
  return { route, along: poisAlong(route.track, await getPois(boundsOf(route.track, 1500))) };
}
const loadMap = async (id: string) => ({ map: await getMapStatus(id), files: await getOfflineFiles(id) });

export function RouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const wide = useWide();
  const data = useStored(() => load(id), id);
  const saved = useStored(() => loadMap(id), id, "mapas");
  const session = useSession();
  const [error, setError] = useState<{ text: string; settings?: boolean } | null>(null);
  const [starting, setStarting] = useState(false);

  if (data === undefined || !saved) return <View style={{ flex: 1 }} />;
  if (data === null) return <View style={{ padding: 20 }}><Text>Esta ruta ya no está guardada.</Text></View>;
  const { route, along } = data;
  const { map, files } = saved;
  const { stats } = route;
  const lines = [{ id, coordinates: route.track.map((p): [number, number] => [p.lng, p.lat]) }];
  const running = session?.routeId === id;

  const start = async () => {
    if (running) return router.push("/navegar");
    if (session && !(await ask("Ya hay una ruta en marcha", "Si empiezas esta, la otra se termina.", "Empezar esta"))) return;
    if (map.state !== "completa" && !(await ask("El mapa no está descargado", "Sin cobertura verás tu posición y el camino, pero no el mapa.", "Empezar igualmente"))) return;
    setStarting(true);
    setError(null);
    const result = await startRoute(id);
    setStarting(false);
    if (result === "ok") router.push("/navegar");
    else if (result !== "cancelada") setError({ text: startProblem[result], settings: result.startsWith("sin-") });
  };

  const attempt = (action: () => Promise<void>) => action().then(() => setError(null), (e) => setError({ text: errorText(e) }));

  const remove = async () => {
    if (!(await ask("¿Borrar esta ruta?", "Se borran la ruta y su mapa descargado.", "Borrar", true))) return;
    router.back();
    await removeRoute(id);
  };

  // La lista deja fuera cimas y miradores: en el mapa ya se ven y aquí taparían lo importante.
  const listed = along.filter((p) => p.poi.kind === "refugio" || p.poi.kind === "agua" || p.poi.kind === "marca");
  const huts = along.filter((p) => p.poi.kind === "refugio" && !p.poi.hut?.closed);
  return (
    <Split
      wide={wide}
      map={
        <RouteMap
          key={files ? "sin-conexion" : "en-linea"}
          offline={files}
          bounds={route.bounds}
          lines={lines}
          pois={along.map((p) => p.poi)}
          onPoiPress={(poi) => router.push({ pathname: "/punto/[id]", params: { id: poi } })}
        />
      }
    >
      <View style={{ padding: 20, gap: 20 }}>
        <View style={{ gap: 4 }}>
          <Text kind="title" accessibilityRole="header" selectable>{route.name}</Text>
          <Text kind="small" muted>{[route.source.name, formatDate(route.source.date)].filter(Boolean).join(" · ")}</Text>
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14 }}>
          <Stat label="Distancia" value={formatKm(stats.distanceM)} />
          <Stat label="Tiempo sin paradas" value={formatDuration(stats.durationMin)} />
          <Stat label="Subida" value={formatM(stats.ascentM)} />
          <Stat label="Bajada" value={formatM(stats.descentM)} />
        </View>

        {route.notice && <Notice>{route.notice}</Notice>}
        {error && <Notice tone="danger">{error.text}</Notice>}
        {error?.settings && process.env.EXPO_OS !== "web" && <Button kind="soft" label="Abrir ajustes del teléfono" icon="settings" onPress={() => void Linking.openSettings()} />}
        <Button label={running ? "Volver a la ruta" : "Empezar ruta"} icon="walk" busy={starting} onPress={start} />
        <OfflineCard route={route} map={map} />

        {stats.minEle !== null && (
          <View style={{ gap: 10 }}>
            <Text kind="heading">Perfil</Text>
            <Profile track={route.track} huts={huts} />
            {route.eleSource === "terreno" && <Text kind="small" muted>Altitudes calculadas con un modelo del terreno: son orientativas.</Text>}
          </View>
        )}

        <View>
          <Text kind="heading">{listed.some((p) => p.poi.kind === "marca") ? "Refugios, agua y puntos del camino" : "Refugios y agua en el camino"}</Text>
          {listed.length === 0 && (
            <Text muted style={{ paddingTop: 8 }}>
              {route.poisAt ? "No hay ninguno registrado a menos de 500 m del camino." : "Todavía no se han descargado."}
            </Text>
          )}
          {listed.map(({ poi, alongM }) => (
            <Row key={`${poi.id}-${alongM}`} onPress={() => router.push({ pathname: "/punto/[id]", params: { id: poi.id } })}>
              <Image source={pins[poi.kind]} style={{ width: 28, height: 28 }} accessibilityIgnoresInvertColors />
              <View style={{ flex: 1, gap: 2 }}>
                <Text kind="heading">{poiTitle(poi)}</Text>
                <Text kind="small" muted={!poi.hut?.closed} color={poi.hut?.closed ? t.danger : undefined}>{poiSummary(poi)}</Text>
              </View>
              <Text kind="small" style={{ fontVariant: ["tabular-nums"] }}>km {(alongM / 1000).toFixed(1).replace(".", ",")}</Text>
            </Row>
          ))}
        </View>

        <View style={{ gap: 10 }}>
          {!running && <Button kind="soft" label="Hacerla al revés" icon="reverse" onPress={() => void attempt(() => reverseRoute(id))} />}
          <Button kind="soft" label="Compartir o guardar GPX" icon="share" onPress={() => void attempt(() => shareGpx(id))} />
        </View>
        {!!route.source.url && <Button kind="soft" label={`Ver en ${route.source.name}`} icon="open" onPress={() => void Linking.openURL(route.source.url)} />}
        <Button kind="danger" label="Borrar ruta" icon="trash" onPress={remove} />
      </View>
    </Split>
  );
}

/** Mapa arriba y datos debajo; en pantallas anchas, el mapa al lado y siempre a la vista. */
function Split({ wide, map, children }: { wide: boolean; map: React.ReactNode; children: React.ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <View role="main" style={{ flex: 1, flexDirection: "row-reverse", backgroundColor: t.background }}>
      {wide && <View style={{ flex: 1 }}>{map}</View>}
      <ScrollView style={wide ? { flexGrow: 0, flexShrink: 0, width: 440 } : { flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        {!wide && <View style={{ height: Math.round(height * 0.4) }}>{map}</View>}
        {children}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: "50%" }}>
      <Text kind={value === NO_DATA ? "heading" : "title"} muted={value === NO_DATA} style={{ fontVariant: ["tabular-nums"] }}>{value}</Text>
      <Text kind="small" muted>{label}</Text>
    </View>
  );
}

function OfflineCard({ route, map }: { route: SavedRoute; map: MapStatus }) {
  const t = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const percent = map.total ? Math.floor((map.done / map.total) * 100) : 0;

  const download = async () => {
    setError(null);
    await downloadForOffline(route.id).catch(async (e) => {
      // Al pararla a propósito no hay nada que avisar.
      if (!stopped.has(route.id)) setError(`${errorText(e)} Lo descargado se conserva: puedes continuar luego.`);
    });
    stopped.delete(route.id);
  };
  const refresh = async () => {
    setUpdating(true);
    setError(null);
    await refreshRoutePois(route.id).catch((e) => setError(errorText(e)));
    setUpdating(false);
  };
  const stop = () => {
    stopped.add(route.id);
    stopDownload(route.id);
  };
  const removeMap = async () => {
    if (await ask("¿Borrar el mapa descargado?", "La ruta se conserva, pero dejará de verse el mapa sin conexión.", "Borrar mapa", true)) await deleteRouteMap(route.id);
  };

  return (
    <View style={{ gap: 12, padding: 16, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: t.line, backgroundColor: t.card }}>
      {error && <Notice>{error}</Notice>}
      {map.state === "completa" ? (
        <>
          {route.poisAt && !route.poisMissing ? (
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Icon name="done" color={t.accent} />
              <Text kind="heading" color={t.accent} style={{ flex: 1 }}>Disponible sin conexión</Text>
            </View>
          ) : (
            <Notice>{route.poisMissing ? `El mapa está listo, pero ${route.poisMissing} no respondió: puede faltar algún refugio.` : "El mapa está listo, pero faltan los refugios y las fuentes."}</Notice>
          )}
          <Text kind="small" muted>
            {`Ocupa ${formatMB(map.bytes)}.`}
            {route.poisAt ? ` Refugios y agua actualizados el ${formatDate(route.poisAt)}.` : ""}
          </Text>
          <Button kind="soft" label="Actualizar refugios y agua" icon="refresh" busy={updating} onPress={refresh} />
          <Button kind="danger" label="Borrar mapa" icon="trash" onPress={removeMap} />
        </>
      ) : map.state === "descargando" ? (
        <>
          <Awake />
          <Text kind="heading">{`Descargando mapa: ${percent} %`}</Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: t.accentSoft, overflow: "hidden" }}>
            <View style={{ height: 8, width: `${percent}%`, backgroundColor: t.accent }} />
          </View>
          <Text kind="small" muted>{`${formatMB(map.bytes)}. No la cierres hasta que termine.`}</Text>
          <Button kind="soft" label="Parar" onPress={stop} />
        </>
      ) : (
        <>
          <Text kind="heading">{map.state === "parcial" ? `Descarga a medias: ${percent} %` : "Llévatela sin conexión"}</Text>
          <Text kind="small" muted>
            {map.state === "parcial" ? "Todavía no sirve sin cobertura. Continúa donde se quedó." : "Guarda el mapa, los refugios y el agua de esta ruta. Hazlo en casa, con wifi."}
          </Text>
          <Button kind={map.state === "parcial" ? "primary" : "soft"} label={map.state === "parcial" ? "Continuar descarga" : "Descargar para usar sin conexión"} icon="download" onPress={download} />
        </>
      )}
    </View>
  );
}

const stopped = new Set<string>();
function Awake() {
  useScreenOn();
  return null;
}
