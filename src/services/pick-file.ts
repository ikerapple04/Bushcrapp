import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { importGpx } from "./library";

const MAX_BYTES = 30e6;

export async function importFile(uri: string, name: string | null): Promise<string> {
  const file = new File(uri);
  if (file.size > MAX_BYTES) throw new Error("El archivo es demasiado grande para ser una ruta.");
  return importGpx(await file.text(), name ?? (/\.gpx$/i.test(file.name) ? decodeURIComponent(file.name) : null));
}

/** Deja elegir un GPX y lo guarda. null si se cancela. No filtra por tipo: muchos móviles no reconocen los GPX. */
export async function pickGpx(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  if (asset.file) return importGpx(await asset.file.text(), asset.name);
  return importFile(asset.uri, asset.name);
}
