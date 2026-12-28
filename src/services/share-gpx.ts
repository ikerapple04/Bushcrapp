import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { exportGpx } from "./library";
import { gpxFileName } from "./gpx-file-name";

/** Abre el menú de compartir del teléfono con la ruta en GPX. */
export async function shareGpx(routeId: string): Promise<void> {
  const gpx = await exportGpx(routeId);
  if (!gpx) return;
  const file = new File(Paths.cache, gpxFileName(gpx.name));
  if (file.exists) file.delete();
  await file.write(gpx.xml);
  await shareAsync(file.uri, { mimeType: "application/gpx+xml", UTI: "com.topografix.gpx" });
}
