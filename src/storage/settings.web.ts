import { get, write } from "./idb";
import type { Settings } from "./settings";

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K] | null> {
  return (await get<Settings[K]>("settings", key)) ?? null;
}

export const setSetting = <K extends keyof Settings>(key: K, value: Settings[K] | null): Promise<void> =>
  write(["settings"], (store) => {
    if (value === null) store("settings").delete(key);
    else store("settings").put(value, key);
  });
