import { exportGpx } from "./library";
import { gpxFileName } from "./gpx-file-name";

/** En el móvil abre el menú de compartir; en el ordenador, o si no se puede, descarga el archivo. */
export async function shareGpx(routeId: string): Promise<void> {
  const gpx = await exportGpx(routeId);
  if (!gpx) return;
  const file = new File([gpx.xml], gpxFileName(gpx.name), { type: "application/gpx+xml" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file], title: gpx.name });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
