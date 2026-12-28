import { useScreenOn } from "@/hooks/use-screen-on";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ask } from "@/components/ask";
import { Icon } from "@/components/icon";
import { poiTitle } from "@/components/poi-label";
import { Button, Notice, Text } from "@/components/ui";
import { formatDuration, formatKm, formatM } from "@/domain/format";
import { boundsOf } from "@/domain/geo";
import { MAX_ACCURACY_M, OFF_ROUTE_M } from "@/domain/off-route";
import { poisAlong } from "@/domain/route-pois";
import { mideMinutes } from "@/domain/route-stats";
import { useSession } from "@/hooks/use-session";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { useWide } from "@/hooks/use-wide";
import type { MapHandle } from "@/map/overlay";
import { RouteMap } from "@/map/route-map";
import { endSession, restoreSession } from "@/navigation/session";
import { alertsAllowed, resumeTracking, stopTracking } from "@/navigation/tracker";
import { getOfflineFiles } from "@/offline/route-map";
import { getPois } from "@/storage/pois";
import { getRoute } from "@/storage/routes";
import { startProblem } from "./route";

const STALE_MS = 45000;

async function load(id: string) {
  const route = id ? await getRoute(id) : null;
  if (!route) return null;
  const [files, pois] = await Promise.all([getOfflineFiles(id), getPois(boundsOf(route.track, 1500))]);
  return { route, files, pois: poisAlong(route.track, pois).map((p) => p.poi) };
}

export function NavigateScreen() {
  useScreenOn();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const session = useSession();
  const id = session?.routeId ?? "";
  const data = useStored(() => load(id), id, "mapas");
  const map = useRef<MapHandle>(null);
  const zoomed = useRef(false);
  const [follow, setFollow] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [mute, setMute] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [panel, setPanel] = useState(220);

  useEffect(() => {
    let alive = true;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    void (async () => {
      if (!(await restoreSession())) return alive && router.replace("/rutas");
      const result = await resumeTracking();
      if (!alive) return;
      if (result !== "ok" && result !== "cancelada") setProblem(startProblem[result]);
      setMute(!(await alertsAllowed().catch(() => true)));
    })();
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const fix = session?.fix ?? null;
  const [lng, lat] = fix?.position ?? [];
  useEffect(() => {
    if (!follow || lng === undefined || lat === undefined || !map.current) return;
    // La primera vez se acerca hasta ver bien el sendero; después respeta el zoom elegido.
    map.current.goTo([lng, lat], zoomed.current ? undefined : 15);
    zoomed.current = true;
  }, [follow, lng, lat, data]);

  if (!session || !data) return <View style={{ flex: 1, backgroundColor: t.background }} />;
  const { route, files, pois } = data;
  const p = session.progress;
  const stale = fix !== null && now - fix.at > STALE_MS;
  const imprecise = fix !== null && (fix.accuracyM === null || fix.accuracyM > MAX_ACCURACY_M);
  const away = p !== null && p.distanceToTrackM > OFF_ROUTE_M;
  const arrived = p !== null && p.remainingM < 40 && !away;
  const timeLeft = p && p.remainingAscentM !== null && route.stats.distanceM ? remainingMinutes(p.remainingM, p.remainingAscentM, route.stats) : null;

  const finish = async () => {
    if (!arrived && !(await ask("¿Terminar la ruta?", "Dejará de avisarte si te sales del camino.", "Terminar"))) return;
    await stopTracking();
    await endSession();
    router.back();
  };

  const status = problem
    ? ({ tone: "danger", text: problem } as const)
    : !fix
      ? ({ tone: "warning", text: "Buscando GPS… Ponte a cielo abierto." } as const)
      : stale
        ? ({ tone: "warning", text: `Sin GPS desde hace ${Math.max(1, Math.round((now - fix.at) / 60000))} min. Lo que ves es tu última posición.` } as const)
        : imprecise
          ? ({ tone: "warning", text: "El GPS es poco preciso ahora mismo. No te fíes del punto del mapa." } as const)
          : away
            ? ({ tone: "danger", text: `Estás fuera de la ruta, a ${formatM(p.distanceToTrackM)} del camino.` } as const)
            : arrived
              ? ({ tone: "ok", text: "Has llegado al final de la ruta." } as const)
              : null;

  return (
    <View role="main" style={{ flex: 1, backgroundColor: t.background }}>
      <RouteMap
        ref={map}
        key={files ? "sin-conexion" : "en-linea"}
        offline={files}
        bounds={route.bounds}
        lines={[{ id, coordinates: route.track.map((q) => [q.lng, q.lat]) }]}
        pois={pois}
        position={fix && { lngLat: fix.position, accuracyM: stale ? null : fix.accuracyM }}
        guideTo={away && p ? p.nearest : null}
        // En la web los créditos van a la derecha: se dejan por encima de los botones redondos.
        bottomInset={wide ? 0 : process.env.EXPO_OS === "web" ? panel + 60 : panel}
        onPoiPress={(poi) => router.push({ pathname: "/punto/[id]", params: { id: poi } })}
        onView={(_, byUser) => byUser && setFollow(false)}
      />
      <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 10, left: 14, right: 14, maxWidth: wide ? 420 : undefined, gap: 10 }}>
        {status && <Notice tone={status.tone}>{status.text}</Notice>}
        {mute && <Notice>Las notificaciones están desactivadas: con la pantalla apagada no podré avisarte.</Notice>}
      </View>

      <View
        onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))}
        style={[
          { position: "absolute", padding: 20, gap: 16, backgroundColor: t.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderCurve: "continuous", boxShadow: "0 -2px 12px rgba(0,0,0,0.18)" },
          wide ? { left: 14, bottom: 14, width: 420, borderRadius: 20 } : { left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + 16 },
        ]}
      >
        <View style={{ position: "absolute", right: 14, top: -64, flexDirection: "row", gap: 10 }}>
          <Round label="Ver toda la ruta" icon="fit" onPress={() => { setFollow(false); map.current?.fit(route.bounds); }} />
          <Round label="Centrar en mi posición" icon="locate" active={follow} onPress={() => { setFollow(true); if (fix) map.current?.goTo(fix.position, 15); }} />
        </View>
        <View style={{ flexDirection: "row", gap: 16 }}>
          <Figure value={p ? formatKm(p.remainingM) : "—"} label="te quedan" />
          <Figure value={p ? formatM(p.remainingAscentM) : "—"} label="por subir" />
          <Figure value={timeLeft === null ? "—" : formatDuration(timeLeft).replace(/ h (\d+) min$/, (_, m: string) => ` h ${m.padStart(2, "0")}`)} label="sin paradas" />
        </View>
        {p && (
          <Pressable
            disabled={!p.nextHut}
            accessibilityRole={p.nextHut ? "button" : undefined}
            onPress={() => p.nextHut && router.push({ pathname: "/punto/[id]", params: { id: p.nextHut.poi.id } })}
            style={{ gap: 2 }}
          >
            <Text kind="small" muted>Siguiente refugio</Text>
            {p.nextHut ? (
              <Text kind="heading">
                {`${poiTitle(p.nextHut.poi)}, a ${formatKm(p.nextHut.distanceM)}${p.nextHut.ascentM !== null ? ` y ${formatM(p.nextHut.ascentM)} de subida` : ""}`}
              </Text>
            ) : (
              <Text>{route.poisAt ? "No queda ninguno en esta ruta." : "No se han descargado los refugios de esta ruta."}</Text>
            )}
          </Pressable>
        )}
        {process.env.EXPO_OS === "web" && <Text kind="small" muted>Deja la pantalla encendida: apagada, la web no puede seguirte ni avisarte.</Text>}
        <Button kind={arrived ? "primary" : "danger"} label="Terminar ruta" onPress={finish} />
      </View>
    </View>
  );
}

/** Tiempo que falta, repartiendo la bajada restante a partir de la subida y bajada totales. */
function remainingMinutes(remainingM: number, ascentM: number, total: { distanceM: number; descentM: number | null }) {
  return mideMinutes(remainingM, ascentM, (total.descentM ?? 0) * (remainingM / total.distanceM));
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text kind="title" adjustsFontSizeToFit numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>{value}</Text>
      <Text kind="small" muted>{label}</Text>
    </View>
  );
}

function Round({ label, icon, active, onPress }: { label: string; icon: "fit" | "locate"; active?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={onPress} style={{ width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: active ? t.accent : t.card, boxShadow: "0 1px 6px rgba(0,0,0,0.25)" }}>
      <Icon name={icon} color={active ? t.onAccent : t.accent} />
    </Pressable>
  );
}
