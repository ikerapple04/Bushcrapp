import { useWindowDimensions } from "react-native";

/** Pantalla de ordenador o tableta en horizontal: caben dos columnas. */
export const useWide = () => useWindowDimensions().width >= 900;
