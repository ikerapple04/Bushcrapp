import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { useWide } from "@/hooks/use-wide";

const TABS = [
  ["index", "/", "Mapa", "map"],
  ["rutas", "/rutas", "Mis rutas", "routes"],
  ["buscar", "/buscar", "Buscar", "search"],
  ["ajustes", "/ajustes", "Ajustes", "settings"],
] as const;

/** En la web: barra abajo en el móvil, menú a la izquierda en el ordenador. */
export default function TabsLayout() {
  const t = useTheme();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? "row-reverse" : "column", backgroundColor: t.background }}>
      <View role="main" style={{ flex: 1 }}>
        <TabSlot style={{ flex: 1 }} />
      </View>
      <TabList
        role="tablist"
        aria-label="Secciones"
        style={
          wide
            ? { width: 220, flexDirection: "column", justifyContent: "flex-start", gap: 4, padding: 14, paddingTop: 24, backgroundColor: t.card, borderRightWidth: 1, borderColor: t.line }
            : { flexDirection: "row", justifyContent: "space-around", paddingTop: 6, paddingBottom: insets.bottom + 6, backgroundColor: t.card, borderTopWidth: 1, borderColor: t.line }
        }
      >
        {TABS.map(([name, href, label, icon]) => (
          <TabTrigger key={name} name={name} href={href} asChild>
            <TabButton label={label} icon={icon} wide={wide} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

function TabButton({ label, icon, wide, isFocused, ...props }: Omit<TabTriggerSlotProps, "ref"> & { label: string; icon: IconName; wide: boolean }) {
  const t = useTheme();
  const ink = isFocused ? t.accent : t.muted;
  return (
    <Pressable
      {...props}
      role="tab"
      aria-selected={!!isFocused}
      accessibilityLabel={label}
      style={
        wide
          ? { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: isFocused ? t.accentSoft : "transparent" }
          : { flex: 1, alignItems: "center", gap: 2, paddingVertical: 4 }
      }
    >
      <View style={wide ? undefined : { paddingHorizontal: 18, paddingVertical: 3, borderRadius: 16, backgroundColor: isFocused ? t.accentSoft : "transparent" }}>
        <Icon name={icon} color={ink} />
      </View>
      <Text kind={wide ? "body" : "small"} color={ink} style={{ fontWeight: isFocused ? "600" : "400", ...(wide ? {} : { fontSize: 12, lineHeight: 16 }) }}>{label}</Text>
    </Pressable>
  );
}
