import { useEffect } from "react";

/** Como en el teléfono, pero el navegador apaga el bloqueo al cambiar de pestaña o de app: al volver se pide otra vez. */
export function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const hold = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      // Puede negarse, por ejemplo con poca batería.
      const got = await navigator.wakeLock?.request("screen").catch(() => null);
      if (alive) lock = got ?? null;
      else void got?.release();
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, []);
}
