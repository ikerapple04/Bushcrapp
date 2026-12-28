import { useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { searchPlaces, type Place } from "@/portals/places";
import { errorText } from "./ask";
import { Icon } from "./icon";
import { Text } from "./ui";

/** Busca un pueblo, una cima o un valle para llevar el mapa hasta allí. */
export function PlaceSearch({ onPick }: { onPick: (place: Place) => void }) {
  const t = useTheme();
  const [text, setText] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = () => {
    setPlaces(null);
    setProblem(null);
  };

  const search = async () => {
    if (busy || text.trim().length < 2) return;
    setBusy(true);
    reset();
    try {
      setPlaces(await searchPlaces(text));
    } catch (e) {
      setProblem(errorText(e));
    }
    setBusy(false);
  };

  return (
    <View style={{ borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: t.line, backgroundColor: t.card, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 14, gap: 10 }}>
        <Icon name="search" color={t.muted} size={20} />
        <TextInput
          value={text}
          onChangeText={(next) => {
            setText(next);
            reset();
          }}
          onSubmitEditing={() => void search()}
          placeholder="Pueblo, cima, valle…"
          placeholderTextColor={t.muted}
          accessibilityLabel="Buscar un lugar en el mapa"
          returnKeyType="search"
          autoCorrect={false}
          style={{ flex: 1, minWidth: 0, height: 46, fontSize: 16, color: t.text }}
        />
        {busy ? (
          <ActivityIndicator color={t.accent} style={{ width: 46 }} />
        ) : (
          !!text && (
            <Pressable accessibilityRole="button" accessibilityLabel="Borrar la búsqueda" onPress={() => (setText(""), reset())} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}>
              <Icon name="close" color={t.muted} size={20} />
            </Pressable>
          )
        )}
      </View>
      {(problem || places?.length === 0) && (
        <Text kind="small" muted accessibilityLiveRegion="polite" style={{ padding: 14, paddingTop: 4 }}>{problem ?? "No se ha encontrado ningún lugar con ese nombre."}</Text>
      )}
      {places?.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          onPress={() => {
            setText(p.name);
            reset();
            onPick(p);
          }}
          style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}
        >
          <Text kind="heading" numberOfLines={1}>{p.name}</Text>
          <Text kind="small" muted numberOfLines={1}>{p.detail}</Text>
        </Pressable>
      ))}
    </View>
  );
}
