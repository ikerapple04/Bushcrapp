import { useWindowDimensions, View } from "react-native";
import { useTheme } from "@/hooks/use-theme";

/** En un ordenador, la app se ve con el tamaño de un móvil. */
export function PhoneFrame({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const wide = width > 600;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: wide ? t.line : t.background, padding: wide ? 20 : 0 }}>
      <View style={{ flex: 1, width: "100%", maxWidth: wide ? 400 : undefined, maxHeight: wide ? 860 : undefined, borderRadius: wide ? 32 : 0, overflow: "hidden", backgroundColor: t.background }}>
        {children}
      </View>
    </View>
  );
}
