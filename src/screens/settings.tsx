import { useState } from "react";
import { Linking, TextInput, View } from "react-native";
import { Page } from "@/components/page";
import { Button, Notice, Text } from "@/components/ui";
import { useStored } from "@/hooks/use-stored";
import { useTheme } from "@/hooks/use-theme";
import { getSetting, setSetting } from "@/storage/settings";

const CREDITS = [
  ["Mapa: OpenFreeMap, © OpenMapTiles, datos de OpenStreetMap", "https://openfreemap.org"],
  ["Senderos, refugios, fuentes y lugares: © colaboradores de OpenStreetMap, ODbL", "https://www.openstreetmap.org/copyright"],
  ["Refugios: © colaboradores de Refuges.info, CC BY-SA 2.0", "https://www.refuges.info"],
  ["Salidas: © Camptocamp y sus autores, CC BY-NC-ND", "https://www.camptocamp.org"],
  ["Relieve: Terrain Tiles de Mapzen en AWS", "https://registry.opendata.aws/terrain-tiles/"],
] as const;

export function SettingsScreen() {
  const t = useTheme();
  const saved = useStored(async () => ({ contact: (await getSetting("contact")) ?? "" }));
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const contact = draft ?? saved?.contact ?? "";

  const save = async () => {
    const value = contact.trim();
    // Va en una cabecera web, que solo admite letras y signos básicos.
    if (value && !/^[\x21-\x7e]{5,80}$/.test(value)) return setMessage({ tone: "danger", text: "Escribe un correo o una dirección web, sin espacios ni acentos." });
    await setSetting("contact", value || null);
    setDraft(value);
    setMessage({ tone: "ok", text: value ? "Guardado. Ya puedes buscar en Camptocamp." : "Contacto borrado." });
  };

  return (
    <Page title="Ajustes">
      {process.env.EXPO_OS === "web" ? <InstallHelp /> : <View style={{ gap: 12 }}>
        <Text kind="heading">Contacto para Camptocamp</Text>
        <Text>Camptocamp pide que cada app diga quién la usa. Puedes poner un correo o una web. Se envía solo a Camptocamp, en cada búsqueda y descarga.</Text>
        <TextInput
          value={contact}
          onChangeText={(v) => { setDraft(v); setMessage(null); }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          accessibilityLabel="Contacto para Camptocamp"
          placeholder="Correo o web"
          placeholderTextColor={t.muted}
          style={{ minHeight: 50, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.card, color: t.text, fontSize: 16 }}
        />
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <Button label="Guardar contacto" onPress={save} disabled={!saved || contact.trim() === saved.contact} />
      </View>}
      <View style={{ gap: 8 }}>
        <Text kind="heading">En la montaña</Text>
        <Text>Esta app es una ayuda. Lleva batería de sobra y otra forma de orientarte. En una emergencia, llama al 112.</Text>
        <Text>Tu posición no sale de este dispositivo. Al buscar, los portales reciben solo lo que escribes, la zona del mapa que miras o la ruta que descargas.</Text>
      </View>
      <View style={{ gap: 10 }}>
        <Text kind="heading">De dónde salen los datos</Text>
        {CREDITS.map(([label, url]) => (
          <Text key={url} kind="small" color={t.accent} accessibilityRole="link" onPress={() => void Linking.openURL(url)}>{label}</Text>
        ))}
      </View>
    </Page>
  );
}

function InstallHelp() {
  return (
    <View style={{ gap: 8 }}>
      <Text kind="heading">Ponla en tu móvil como una app</Text>
      <Text>iPhone: ábrela en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio».</Text>
      <Text>Android: ábrela en Chrome, pulsa el menú de tres puntos y elige «Añadir a pantalla de inicio».</Text>
      <Text>Hazlo antes de descargar rutas y ábrela siempre desde ese icono. En el iPhone, Safari puede borrar lo guardado si pasas 7 días sin entrar; con el icono no ocurre.</Text>
      <Text muted>Las rutas se guardan en cada dispositivo por separado.</Text>
    </View>
  );
}
