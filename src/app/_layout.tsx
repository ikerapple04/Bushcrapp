import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useColorScheme } from "react-native";
import { PhoneFrame } from "@/components/phone-frame";
import { useTheme } from "@/hooks/use-theme";
import { useSharedFile } from "@/hooks/use-shared-file";
import { restoreSession } from "@/navigation/session";

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function Layout() {
  const t = useTheme();
  const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  useSharedFile();

  useEffect(() => {
    void restoreSession();
    if (process.env.EXPO_OS === "web") return;
    const tap = Notifications.addNotificationResponseReceivedListener(() => router.navigate("/navegar"));
    return () => tap.remove();
  }, []);

  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: t.accent, background: t.background, card: t.background, text: t.text, border: t.line } }}>
      <StatusBar style="auto" />
      <PhoneFrame>
      <Stack screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: "minimal" }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="ruta/[id]" options={{ title: "Ruta" }} />
        <Stack.Screen name="punto/[id]" options={{ title: "" }} />
        <Stack.Screen name="importar" options={{ title: "Abrir ruta" }} />
        <Stack.Screen name="navegar" options={{ headerShown: false }} />
      </Stack>
      </PhoneFrame>
    </ThemeProvider>
  );
}
