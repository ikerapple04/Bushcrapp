import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { errorText } from "@/components/ask";
import { COLUMN } from "@/components/page";
import { Button, Notice, Text } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { importFile } from "@/services/import-file";

export function ImportScreen() {
  const t = useTheme();
  const { uri } = useLocalSearchParams<{ uri?: string }>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (uri ? importFile(uri, null) : Promise.reject(new Error("No ha llegado ningún archivo.")))
      .then((id) => alive && router.replace({ pathname: "/ruta/[id]", params: { id } }))
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [uri]);

  return (
    <View style={{ flex: 1, padding: 20, gap: 16, ...COLUMN }}>
      {error ? (
        <>
          <Notice tone="danger">{error}</Notice>
          <Button label="Ir a mis rutas" onPress={() => router.replace("/rutas")} />
        </>
      ) : (
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <ActivityIndicator color={t.accent} />
          <Text>Guardando la ruta…</Text>
        </View>
      )}
    </View>
  );
}
