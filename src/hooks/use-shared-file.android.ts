import { useIncomingShare } from "expo-sharing";
import { router } from "expo-router";
import { useEffect } from "react";

/** Abre los GPX que llegan con el botón «Compartir» de otra app. */
export function useSharedFile() {
  const { resolvedSharedPayloads, clearSharedPayloads } = useIncomingShare();
  const uri = resolvedSharedPayloads.find((p) => p.contentUri)?.contentUri;
  useEffect(() => {
    if (!uri) return;
    clearSharedPayloads();
    router.navigate({ pathname: "/importar", params: { uri } });
  }, [uri, clearSharedPayloads]);
}
