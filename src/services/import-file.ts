import { File } from "expo-file-system";
import { importGpx } from "./library";

const MAX_BYTES = 30e6;

export async function importFile(uri: string, name: string | null): Promise<string> {
  const file = new File(uri);
  if (file.size > MAX_BYTES) throw new Error("El archivo es demasiado grande para ser una ruta.");
  return importGpx(await file.text(), name ?? (/\.gpx$/i.test(file.name) ? decodeURIComponent(file.name) : null));
}
