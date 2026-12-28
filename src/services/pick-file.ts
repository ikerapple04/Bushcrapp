import * as DocumentPicker from "expo-document-picker";
import { importFile } from "./import-file";
import { importGpx } from "./library";

const MAX_BYTES = 30e6;
type Readable = { name: string; size: number; text: () => Promise<string> };
export type Imported = { ids: string[]; failed: string[] };

/** Abre varios archivos. Si alguno falla, los demás se guardan igual; si fallan todos, lanza el primer error. */
async function each<T extends { name: string }>(items: T[], open: (item: T) => Promise<string>): Promise<Imported> {
  const out: Imported = { ids: [], failed: [] };
  let first: unknown;
  for (const item of items) {
    try {
      out.ids.push(await open(item));
    } catch (e) {
      first ??= e;
      out.failed.push(item.name);
    }
  }
  if (items.length && !out.ids.length) throw first;
  return out;
}

export const importFiles = (files: Readable[]) =>
  each(files, async (f) => {
    if (f.size > MAX_BYTES) throw new Error("El archivo es demasiado grande para ser una ruta.");
    return importGpx(await f.text(), f.name);
  });

/** Deja elegir uno o varios GPX y los guarda. No filtra por tipo: muchos móviles no reconocen los GPX. */
export async function pickGpx(): Promise<Imported> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: true });
  const assets = picked.assets ?? [];
  const files = assets.flatMap((a) => (a.file ? [a.file] : []));
  return files.length ? importFiles(files) : each(assets, (a) => importFile(a.uri, a.name));
}
