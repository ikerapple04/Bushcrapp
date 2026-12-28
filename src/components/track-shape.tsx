import Svg, { Polyline } from "react-native-svg";
import { toMercator } from "@/domain/geo";
import type { LngLat } from "@/domain/types";
import { useTheme } from "@/hooks/use-theme";
import { mapColors } from "@/theme/colors";

/** La forma del recorrido en pequeño: se reconoce una ruta antes por su dibujo que por su nombre. */
export function TrackShape({ points, size = 52 }: { points: LngLat[]; size?: number }) {
  const t = useTheme();
  const xy = points.map(toMercator);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = (size - 12) / Math.max(x1 - x0, y1 - y0, 1);
  const ox = (size - (x1 - x0) * scale) / 2;
  const oy = (size - (y1 - y0) * scale) / 2;
  const path = xy.map(([x, y]) => `${(ox + (x - x0) * scale).toFixed(1)},${(oy + (y1 - y) * scale).toFixed(1)}`).join(" ");
  return (
    <Svg width={size} height={size} style={{ backgroundColor: t.accentSoft, borderRadius: 10 }}>
      <Polyline points={path} fill="none" stroke={mapColors.route} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}
