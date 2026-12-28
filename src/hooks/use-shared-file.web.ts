import { router } from "expo-router";
import { useEffect } from "react";
import { importFiles } from "@/services/pick-file";
import { choose, errorText } from "@/components/ask.web";

type LaunchQueue = { setConsumer(use: (launch: { files?: { getFile(): Promise<File> }[] }) => void): void };

async function openFiles(files: File[]) {
  if (!files.length) return;
  try {
    const { ids, failed } = await importFiles(files.map((f) => ({ name: f.name, size: f.size, text: () => f.text() })));
    router.navigate(ids.length === 1 ? { pathname: "/ruta/[id]", params: { id: ids[0] } } : "/rutas");
    if (failed.length) await choose("No se han podido abrir todos", failed.join(", "), []);
  } catch (e) {
    await choose("No se ha podido abrir", errorText(e), []);
  }
}

/** Abre los GPX que se arrastran a la ventana o que se abren con la web instalada en el ordenador. */
export function useSharedFile() {
  useEffect(() => {
    const over = (e: DragEvent) => e.dataTransfer?.types.includes("Files") && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      void openFiles([...e.dataTransfer.files]);
    };
    addEventListener("dragover", over);
    addEventListener("drop", drop);
    (window as { launchQueue?: LaunchQueue }).launchQueue?.setConsumer(async ({ files }) => openFiles(await Promise.all((files ?? []).map((f) => f.getFile()))));
    return () => {
      removeEventListener("dragover", over);
      removeEventListener("drop", drop);
    };
  }, []);
}
