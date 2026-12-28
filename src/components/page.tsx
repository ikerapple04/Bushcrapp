import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/use-theme";
import { Text } from "./ui";

/** En el navegador las pestañas van arriba y tapan el contenido. */
export const WEB_TABS = process.env.EXPO_OS === "web" ? 60 : 0;

/** Página de una pestaña: título grande y contenido con desplazamiento. */
export function Page({ title, children }: { title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top + 20 + WEB_TABS, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 16 }}
    >
      <Text kind="title" accessibilityRole="header" style={{ fontSize: 30, lineHeight: 36 }}>{title}</Text>
      <View style={{ gap: 16 }}>{children}</View>
    </ScrollView>
  );
}
