import type { OfflineFiles } from "@/map/style";
import type { MapStatus } from "./route-map";

/** En el navegador no se pueden guardar mapas: eso solo lo hace la app del teléfono. */
export const SUPPORTED = false;
export const getMapStatus = async (_routeId: string): Promise<MapStatus> => ({ state: "ninguna", done: 0, total: 0, bytes: 0 });
export const getOfflineFiles = async (_routeId: string): Promise<OfflineFiles | null> => null;
export const downloadRouteMap = async (_routeId: string): Promise<void> => {};
export const stopDownload = (_routeId: string): void => {};
export const deleteRouteMap = async (_routeId: string): Promise<void> => {};
