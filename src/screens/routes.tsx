import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { errorText } from "@/components/ask";
import { Icon } from "@/components/icon";
import { Page } from "@/components/page";
import { TrackShape } from "@/components/track-shape";
import { Button, Empty, Notice, Row, Text } from "@/components/ui";
import { formatDuration, formatKm, formatM } from "@/domain/format";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { getMapStatus, type MapStatus } from "@/offline/route-map";
import { pickGpx } from "@/services/pick-file";
import { listRoutes, type SavedRoute } from "@/storage/routes";

const load = async () => Promise.all((await listRoutes()).map(async (route) => ({ route, map: await getMapStatus(route.id) })));

export function offlineLabel(route: SavedRoute, map: MapStatus): { text: string; ready: boolean } {
  if (map.state === "descargando") return { text: `Descargando mapa: ${map.total ? Math.floor((map.done / map.total) * 100) : 0} %`, ready: false };
  if (map.state === "parcial") return { text: "Mapa a medias", ready: false };
  if (map.state === "ninguna") return { text: "Mapa sin descargar", ready: false };
  if (!route.poisAt || route.poisMissing) return { text: "Mapa listo; faltan refugios", ready: false };
  return { text: "Disponible sin conexión", ready: true };
}

export function RoutesScreen() {
  const t = useTheme();
  const items = useStored(load, "", "mapas");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = (id: string) => router.push({ pathname: "/ruta/[id]", params: { id } });

  const pick = async () => {
    setBusy(true);
    setError(null);
    try {
      const { ids, failed } = await pickGpx();
      if (failed.length) setError(`No se han podido abrir: ${failed.join(", ")}.`);
      else if (ids.length === 1) open(ids[0]);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  return (
    <Page title="Mis rutas">
      {error && <Notice tone="danger">{error}</Notice>}
      {items?.length === 0 && (
        <Empty title="Aún no tienes rutas">
          <Text muted>Busca una en los portales, o abre un archivo GPX que ya tengas.</Text>
          <Button label="Buscar rutas" icon="search" onPress={() => router.navigate("/buscar")} />
        </Empty>
      )}
      <View>
        {items?.map(({ route, map }) => {
          const { text, ready } = offlineLabel(route, map);
          return (
            <Row key={route.id} onPress={() => open(route.id)}>
              <TrackShape points={route.preview} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text kind="heading" numberOfLines={2}>{route.name}</Text>
                <Text kind="small" muted>
                  {[formatKm(route.stats.distanceM), route.stats.ascentM !== null && `+${formatM(route.stats.ascentM)}`, route.stats.durationMin !== null && formatDuration(route.stats.durationMin)].filter(Boolean).join(" · ")}
                </Text>
                <Text kind="small" color={ready ? t.accent : t.warning}>{text}</Text>
              </View>
              <Icon name="chevron" color={t.muted} />
            </Row>
          );
        })}
      </View>
      <Button kind="soft" label="Abrir archivos GPX" icon="file" busy={busy} onPress={pick} />
    </Page>
  );
}
