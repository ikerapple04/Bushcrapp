import { useEffect, useRef, useState } from "react";
import { onStorageChange } from "@/storage/changes";

/** Lee datos guardados y los vuelve a leer cuando cambian. undefined mientras carga. */
export function useStored<T>(load: () => Promise<T>, key = ""): T | undefined {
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
    const off = onStorageChange(safeRead);
    return () => {
      alive = false;
      off();
    };
  }, [key]);
  return state && state.key === key ? state.value : undefined;
}
