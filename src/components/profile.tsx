import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { formatKm, formatM } from "@/domain/format";
import { cumulativeDistances } from "@/domain/geo";
import type { PoiAlong } from "@/domain/progress";
import type { TrackPoint } from "@/domain/types";
import { useTheme } from "@/hooks/use-theme";
import { mapColors } from "@/theme/colors";
import { Text } from "./ui";

const HEIGHT = 120;
const SAMPLES = 160;

/** Perfil de altitud, con los refugios marcados. */
export function Profile({ track, huts }: { track: TrackPoint[]; huts: PoiAlong[] }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const cum = cumulativeDistances(track);
  const total = cum.at(-1)!;
  let k = 0;
  const eleAt = (m: number) => {
    while (k > 0 && cum[k] > m) k--;
    while (k < cum.length - 2 && cum[k + 1] < m) k++;
    const f = (m - cum[k]) / (cum[k + 1] - cum[k] || 1);
    return track[k].ele! + f * (track[k + 1].ele! - track[k].ele!);
  };
  const eles = Array.from({ length: SAMPLES + 1 }, (_, i) => eleAt((total * i) / SAMPLES));
  const min = Math.min(...eles);
  const max = Math.max(...eles);
  // Al menos 200 m de escala, para que un paseo llano no parezca un puerto.
  const span = Math.max(max - min, 200);
  const y = (ele: number) => HEIGHT - 6 - ((ele - min) / span) * (HEIGHT - 18);
  const top = eles.map((e, i) => `${i ? "L" : "M"}${((width * i) / SAMPLES).toFixed(1)} ${y(e).toFixed(1)}`).join("");

  return (
    <View
      accessible
      accessibilityLabel={`Perfil: de ${formatM(min)} a ${formatM(max)} de altitud en ${formatKm(total)}`}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ gap: 6 }}
    >
      <View style={{ height: HEIGHT }}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            <Path d={`${top}L${width} ${HEIGHT}L0 ${HEIGHT}Z`} fill={t.accentSoft} />
            <Path d={top} fill="none" stroke={t.accent} strokeWidth={2.2} strokeLinejoin="round" />
            {huts.map((h) => {
              const x = (width * h.alongM) / total;
              const top = y(eleAt(h.alongM));
              return [
                <Line key={`l${h.poi.id}${h.alongM}`} x1={x} x2={x} y1={top} y2={HEIGHT} stroke={mapColors.refugio} strokeWidth={1.2} strokeDasharray="3 3" />,
                <Circle key={`c${h.poi.id}${h.alongM}`} cx={x} cy={top} r={5} fill={mapColors.refugio} stroke={t.background} strokeWidth={2} />,
              ];
            })}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text kind="small" muted>Mín. {formatM(min)}</Text>
        <Text kind="small" muted>Máx. {formatM(max)}</Text>
        <Text kind="small" muted>{formatKm(total)}</Text>
      </View>
    </View>
  );
}
