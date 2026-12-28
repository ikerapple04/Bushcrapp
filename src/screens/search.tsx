import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { ActivityIndicator, Linking, Switch, TextInput, View } from "react-native";
import { errorText } from "@/components/ask";
import { Icon } from "@/components/icon";
import { Page } from "@/components/page";
import { Button, Chip, Notice, Row, Text } from "@/components/ui";
import type { RouteSummary } from "@/domain/types";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { searchOutings } from "@/portals/camptocamp";
import { PortalError } from "@/portals/http";
import { searchRoutes } from "@/portals/osm";
import { downloadFromPortal } from "@/services/library";
import { pickGpx } from "@/services/pick-file";
import { listRoutes } from "@/storage/routes";
import { getSetting } from "@/storage/settings";

type Found = { loading?: boolean; results?: RouteSummary[]; error?: unknown };
type Tab = "osm" | "camptocamp" | "otros";
const WEB = process.env.EXPO_OS === "web";
// Camptocamp exige un contacto que el navegador no deja enviar: en la web se abre su página, como los demás.
const TABS: [Tab, string][] = [["osm", "Senderos señalizados"], ...(WEB ? [] : ([["camptocamp", "Salidas de gente"]] as [Tab, string][])), ["otros", WEB ? "Rutas de gente" : "Otros portales"]];
const ABOUT = {
  osm: "GR, PR y otros caminos marcados, de OpenStreetMap.",
  camptocamp: "Recorridos grabados por montañeros, de Camptocamp.",
};
const SITES = [
  ["Wikiloc", "https://es.wikiloc.com"],
  ["Komoot", "https://www.komoot.com/es-es/discover"],
  ["Outdooractive", "https://www.outdooractive.com/es/"],
  ["AllTrails", "https://www.alltrails.com/es/"],
  ["Visorando", "https://www.visorando.com"],
  ["Strava", "https://www.strava.com/routes"],
  ["Camptocamp", "https://www.camptocamp.org/outings?act=hiking"],
].filter(([name]) => WEB || name !== "Camptocamp");

export function SearchScreen() {
  const t = useTheme();
  const [tab, setTab] = useState<Tab>("osm");
  const [text, setText] = useState("");
  const [inZone, setInZone] = useState(true);
  const [found, setFound] = useState<Partial<Record<Tab, Found>>>({});
  const setState = (next: Found) => setFound((f) => ({ ...f, [tab]: next }));
  const [saving, setSaving] = useState<string | null>(null);
  const saved = useStored(async () => new Set((await listRoutes()).map((r) => r.id)));
  const open = (id: string) => router.push({ pathname: "/ruta/[id]", params: { id } });

  const search = async () => {
    if (tab === "otros") return;
    if (!inZone && text.trim().length < 3) return setState({ error: new Error("Escribe al menos 3 letras, o busca en la zona del mapa.") });
    setState({ loading: true });
    try {
      const view = inZone ? await getSetting("lastView") : null;
      if (inZone && (!view || view.zoom < 8)) throw new Error("Abre la pestaña Mapa, acércate a la zona que te interesa y vuelve aquí.");
      const results = tab === "osm" ? await searchRoutes(text, view?.bounds ?? null) : await searchOutings(text, view?.bounds ?? null, await getSetting("contact"));
      setState({ results });
    } catch (error) {
      setState({ error });
    }
  };

  const save = async (r: RouteSummary) => {
    setSaving(r.id);
    try {
      open(await downloadFromPortal(r));
    } catch (error) {
      setState({ ...found[tab], error });
    }
    setSaving(null);
  };

  const visible = found[tab] ?? {};
  return (
    <Page title="Buscar rutas">
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {TABS.map(([id, label]) => (
          <Chip key={id} label={label} selected={tab === id} onPress={() => setTab(id)} />
        ))}
      </View>

      {tab === "otros" ? (
        <OtherPortals onImported={open} />
      ) : (
        <>
          <Text kind="small" muted>{ABOUT[tab]}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={search}
            returnKeyType="search"
            placeholder="Nombre, por ejemplo Aneto o GR 11"
            accessibilityLabel="Nombre de la ruta"
            placeholderTextColor={t.muted}
            style={{ minHeight: 50, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.card, color: t.text, fontSize: 16 }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ flex: 1 }}>Solo en la zona del mapa</Text>
            <Switch accessibilityLabel="Solo en la zona del mapa" value={inZone} onValueChange={setInZone} trackColor={{ true: t.accent, false: t.line }} thumbColor={t.card} />
          </View>
          <Button label="Buscar" icon="search" busy={visible.loading} onPress={search} />
          {!!visible.error && <Notice>{errorText(visible.error)}</Notice>}
          {visible.error instanceof PortalError && visible.error.kind === "falta-contacto" && (
            <Button kind="soft" label="Ir a Ajustes" icon="settings" onPress={() => router.navigate("/ajustes")} />
          )}
          {visible.results?.length === 0 && <Text muted>No hay rutas con esa búsqueda. Prueba con otra zona o con menos palabras.</Text>}
          <View>
            {visible.results?.map((r) => {
              const id = `${r.portal}-${r.id}`;
              const have = saved?.has(id);
              return (
                <Row key={id} onPress={saving ? undefined : () => (have ? open(id) : void save(r))}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text kind="heading">{r.name}</Text>
                    <Text kind="small" muted>{have ? "Ya la tienes guardada" : r.detail}</Text>
                  </View>
                  {saving === r.id ? <ActivityIndicator color={t.accent} /> : <Icon name={have ? "done" : "download"} color={t.accent} />}
                </Row>
              );
            })}
          </View>
          {!!visible.results?.length && (
            <Text kind="small" muted>
              {tab === "osm" ? "© Colaboradores de OpenStreetMap, licencia ODbL." : "Salidas de Camptocamp, licencia CC BY-NC-ND. La autoría figura en la página de cada salida."}
            </Text>
          )}
        </>
      )}
    </Page>
  );
}

function OtherPortals({ onImported }: { onImported: (id: string) => void }) {
  const t = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = async () => {
    setBusy(true);
    setError(null);
    try {
      const { ids, failed } = await pickGpx();
      if (failed.length) setError(`No se han podido abrir: ${failed.join(", ")}.`);
      else if (ids.length === 1) onImported(ids[0]);
      else if (ids.length) router.navigate("/rutas");
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };
  return (
    <>
      <Text>{`Descarga el archivo GPX en la web del portal y ábrelo aquí.${WEB ? "" : " También puedes compartirlo con esta app desde Archivos o Descargas."}`}</Text>
      <Text kind="small" muted>Algunos portales piden cuenta o suscripción para descargar el GPX.</Text>
      <View>
        {SITES.map(([name, url]) => (
          <Row key={name} label={`Abrir ${name}`} onPress={() => void Linking.openURL(url).catch(() => WebBrowser.openBrowserAsync(url))}>
            <Text kind="heading" style={{ flex: 1 }}>{name}</Text>
            <Icon name="open" color={t.muted} />
          </Row>
        ))}
      </View>
      {error && <Notice tone="danger">{error}</Notice>}
      <Button label="Abrir archivos GPX" icon="file" busy={busy} onPress={pick} />
    </>
  );
}
