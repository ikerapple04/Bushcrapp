import { useLocalSearchParams } from "expo-router";
import { Image, Linking, ScrollView, View } from "react-native";
import { COLUMN } from "@/components/page";
import { Button, Notice, Text } from "@/components/ui";
import { poiSummary, poiTitle } from "@/components/poi-label";
import { formatDate, formatM, NO_DATA } from "@/domain/format";
import type { Poi } from "@/domain/types";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { pins } from "@/map/pins";
import { getPoi } from "@/storage/pois";

export function facts(p: Poi): [string, string][] {
  const rows: [string, string | null | undefined][] = [["Altitud", p.ele === null ? null : formatM(p.ele)]];
  if (p.hut) {
    rows.push(
      ["Tipo", p.hut.guarded === null ? null : p.hut.guarded ? "Guardado" : "Libre, sin guarda"],
      ["Plazas", p.hut.capacity?.toString()],
      ["Apertura", p.hut.openingHours],
      ["Teléfono", p.hut.phone],
    );
  }
  if (p.water) rows.push(["Potable", p.water.drinkable === null ? null : p.water.drinkable ? "Consta como potable" : "No"]);
  return rows.map(([k, v]) => [k, v || NO_DATA]);
}

export function PoiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const poi = useStored(() => getPoi(id), id);
  if (poi === undefined) return <View style={{ flex: 1 }} />;
  if (poi === null) return <View style={{ padding: 20 }}><Text>Este punto ya no está guardado.</Text></View>;
  const { hut } = poi;
  // El primer número: los portales a veces escriben varios separados por punto y coma.
  const phone = hut?.phone?.split(/[;,/]/)[0].replace(/[^\d+]/g, "");

  return (
    <ScrollView role="main" style={{ backgroundColor: t.background }} contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48, ...COLUMN }}>
      <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <Image source={pins[poi.kind]} style={{ width: 28, height: 28 }} />
        <View style={{ flex: 1 }}>
          <Text kind="title" accessibilityRole="header" selectable>{poiTitle(poi)}</Text>
          <Text muted>{poiSummary(poi)}</Text>
        </View>
      </View>
      {hut?.notice && <Notice tone="danger">{`Aviso del portal: ${hut.notice}`}</Notice>}
      {hut && <Notice>Llama o consulta su web antes de ir. Estos datos no confirman que esté abierto ni que haya plazas.</Notice>}
      {poi.kind === "agua" && <Notice>Las fuentes de montaña pueden estar secas. Si no consta que sea potable, trátala antes de beber.</Notice>}
      {poi.note && <Text selectable>{poi.note}</Text>}
      <View>
        {facts(poi).map(([label, value]) => (
          <View key={label} style={{ flexDirection: "row", gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderColor: t.line }}>
            <Text muted style={{ width: 96 }}>{label}</Text>
            <Text selectable muted={value === NO_DATA} style={{ flex: 1 }}>{value}</Text>
          </View>
        ))}
      </View>
      {!!phone && phone.length > 5 && <Button label="Llamar" icon="phone" onPress={() => void Linking.openURL(`tel:${phone}`)} />}
      {hut?.website && <Button kind="soft" label="Abrir su web" icon="open" onPress={() => void Linking.openURL(hut.website!)} />}
      <View style={{ gap: 10 }}>
        {[poi.source, ...(poi.otherSources ?? [])].map((s) => (
          <Text key={s.url} kind="small" {...(s.url ? { color: t.accent, accessibilityRole: "link" as const, onPress: () => void Linking.openURL(s.url) } : { muted: true })}>
            {`Fuente: ${s.name}${formatDate(s.date) ? `, editado el ${formatDate(s.date)}` : ""}`}
          </Text>
        ))}
        <Text kind="small" muted selectable>{`${poi.lat.toFixed(5)}, ${poi.lng.toFixed(5)}`}</Text>
      </View>
    </ScrollView>
  );
}
