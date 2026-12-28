import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/use-theme";
import { Text } from "./ui";

/** Ancho cómodo para leer en pantallas grandes; en el móvil no se nota. */
export const COLUMN = { width: "100%", maxWidth: 720, alignSelf: "center" } as const;

/** Página de una pestaña: título grande y contenido con desplazamiento. */
export function Page({ title, children }: { title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 16, ...COLUMN }}
    >
      <Text kind="title" accessibilityRole="header" style={{ fontSize: 30, lineHeight: 36 }}>{title}</Text>
      <View style={{ gap: 16 }}>{children}</View>
    </ScrollView>
  );
}
