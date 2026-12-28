import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

/** Al tocar el aviso de desvío se abre la ruta en marcha. */
export function useAlertTap() {
  useEffect(() => {
    const tap = Notifications.addNotificationResponseReceivedListener(() => router.navigate("/navegar"));
    return () => tap.remove();
  }, []);
}
