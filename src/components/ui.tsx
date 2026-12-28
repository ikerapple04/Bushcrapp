import { ActivityIndicator, Pressable, Text as RNText, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { Icon, type IconName } from "./icon";

const sizes = {
  big: { fontSize: 34, lineHeight: 40, fontWeight: "700", fontVariant: ["tabular-nums"] },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "700" },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
} as const;

export function Text({ kind = "body", muted, color, style, ...rest }: TextProps & { kind?: keyof typeof sizes; muted?: boolean; color?: string }) {
  const t = useTheme();
  return <RNText {...rest} style={[sizes[kind], { color: color ?? (muted ? t.muted : t.text) }, style]} />;
}

type ButtonProps = { label: string; onPress: () => void; icon?: IconName; kind?: "primary" | "soft" | "danger"; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> };
export function Button({ label, onPress, icon, kind = "primary", busy, disabled, style }: ButtonProps) {
  const t = useTheme();
  const [background, ink] = { primary: [t.accent, t.onAccent], soft: [t.accentSoft, t.accent], danger: [t.dangerSoft, t.danger] }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 50, borderRadius: 12, borderCurve: "continuous", paddingHorizontal: 18, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: background, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon && <Icon name={icon} color={ink} />}
      <Text kind="heading" color={ink} style={{ flexShrink: 1, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ children, tone = "warning" }: { children: string; tone?: "warning" | "danger" | "ok" }) {
  const t = useTheme();
  const [background, ink] = { warning: [t.warningSoft, t.warning], danger: [t.dangerSoft, t.danger], ok: [t.accentSoft, t.accent] }[tone];
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 10, borderCurve: "continuous", backgroundColor: background }}>
      <Icon name={tone === "ok" ? "done" : "warning"} color={ink} size={20} />
      <Text kind="small" color={ink} selectable style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={6}
      style={{ minHeight: 38, justifyContent: "center", paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, borderColor: selected ? t.accent : t.line, backgroundColor: selected ? t.accent : t.card }}
    >
      <Text kind="small" color={selected ? t.onAccent : t.text} style={{ fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, onPress, label }: { children: React.ReactNode; onPress?: () => void; label?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingVertical: 12, borderBottomWidth: 1, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}
    >
      {children}
    </Pressable>
  );
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12, paddingVertical: 32 }}>
      <Text kind="title">{title}</Text>
      {children}
    </View>
  );
}
