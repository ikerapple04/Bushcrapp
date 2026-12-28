import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useColorScheme } from "react-native";
import { DialogHost } from "@/components/dialog-host";
import { useAlertTap } from "@/hooks/use-alert-tap";
import { useTheme } from "@/hooks/use-theme";
import { useSharedFile } from "@/hooks/use-shared-file";
import { restoreSession } from "@/navigation/session";

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function Layout() {
  const t = useTheme();
  const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  useSharedFile();
  useAlertTap();

  useEffect(() => {
    void restoreSession();
  }, []);

  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: t.accent, background: t.background, card: t.background, text: t.text, border: t.line } }}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: "minimal" }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="ruta/[id]" options={{ title: "Ruta" }} />
        <Stack.Screen name="punto/[id]" options={{ title: "" }} />
        <Stack.Screen name="importar" options={{ title: "Abrir ruta" }} />
        <Stack.Screen name="navegar" options={{ headerShown: false }} />
      </Stack>
      <DialogHost />
    </ThemeProvider>
  );
}
