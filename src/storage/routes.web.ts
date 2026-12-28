import type { Route, TrackPoint } from "@/domain/types";
import { notifyChange } from "./changes";
import { get, getAll, update, write } from "./idb";
import { describeRoute, type SavedRoute } from "./saved-route";

export type { SavedRoute };

export async function saveRoute(route: Route): Promise<void> {
  const described = describeRoute(route);
  await write(["routes", "tracks"], (store) => {
    const old = store("routes").get(route.id);
    old.onsuccess = () => {
      const { savedAt = new Date().toISOString(), poisAt = null, poisMissing = null } = (old.result ?? {}) as Partial<SavedRoute>;
      store("routes").put({ ...described, savedAt, poisAt, poisMissing } satisfies SavedRoute, route.id);
      store("tracks").put(route.track.map(({ lng, lat, ele }) => ({ lng, lat, ele })), route.id);
    };
  });
  notifyChange();
}

export async function listRoutes(): Promise<SavedRoute[]> {
  return (await getAll<SavedRoute>("routes")).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function getRoute(id: string): Promise<(SavedRoute & { track: TrackPoint[] }) | null> {
  const [saved, track] = await Promise.all([get<SavedRoute>("routes", id), get<TrackPoint[]>("tracks", id)]);
  return saved && track ? { ...saved, track } : null;
}

export async function deleteRouteRow(id: string): Promise<void> {
  await write(["routes", "tracks"], (store) => {
    store("routes").delete(id);
    store("tracks").delete(id);
  });
  notifyChange();
}

export async function setPoisStatus(id: string, missing: string | null): Promise<void> {
  await update<SavedRoute>("routes", id, (r) => r && { ...r, poisAt: new Date().toISOString(), poisMissing: missing });
  notifyChange();
}
