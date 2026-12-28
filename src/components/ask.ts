import { Alert } from "react-native";

/** Pregunta de sí o no. */
export function ask(title: string, message: string, confirm: string, destructive = false): Promise<boolean> {
  if (process.env.EXPO_OS === "web") return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancelar", style: "cancel", onPress: () => resolve(false) },
      { text: confirm, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}
export const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Algo ha fallado. Prueba otra vez.");
