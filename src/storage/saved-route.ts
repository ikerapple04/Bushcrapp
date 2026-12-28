import { boundsOf, simplify } from "@/domain/geo";
import { routeStats } from "@/domain/route-stats";
import type { Bounds, LngLat, Route, RouteStats } from "@/domain/types";

/** Lo necesario para listar una ruta sin leer su recorrido completo. */
export type SavedRoute = Omit<Route, "track"> & {
  stats: RouteStats;
  bounds: Bounds;
  /** Recorrido simplificado, para dibujarlo en listas y en el mapa general. */
  preview: LngLat[];
  savedAt: string;
  poisAt: string | null;
  poisMissing: string | null;
};

export function describeRoute({ track, ...rest }: Route) {
  return {
    ...rest,
    stats: routeStats(track),
    bounds: boundsOf(track),
    preview: simplify(track, 15).map((p): LngLat => [p.lng, p.lat]),
  };
}
