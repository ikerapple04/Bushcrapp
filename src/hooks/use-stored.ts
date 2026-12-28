import { useEffect, useRef, useState } from "react";
import { onStorageChange, type Change } from "@/storage/changes";

/** Lee datos guardados y los vuelve a leer cuando cambian. undefined mientras carga. Las descargas de mapas solo cuentan si se pide «mapas». */
export function useStored<T>(load: () => Promise<T>, key = "", watch: Change = "datos"): T | undefined {
  const [state, setState] = useState<{ key: string; value: T } | null>(null);
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });
  useEffect(() => {
    let alive = true;
    let turn = 0;
    const read = async () => {
      const mine = ++turn;
      const value = await loader.current();
      if (alive && mine === turn) setState({ key, value });
    };
    const safeRead = () => void read().catch((e) => console.warn(e));
    safeRead();
    const off = onStorageChange((change) => (change === "datos" || watch === "mapas") && safeRead());
    return () => {
      alive = false;
      off();
    };
  }, [key, watch]);
  return state && state.key === key ? state.value : undefined;
}
