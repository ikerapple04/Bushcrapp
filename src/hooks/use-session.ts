import { useSyncExternalStore } from "react";
import { getSessionView, onSessionChange } from "@/navigation/session";

export const useSession = () => useSyncExternalStore(onSessionChange, getSessionView, getSessionView);
