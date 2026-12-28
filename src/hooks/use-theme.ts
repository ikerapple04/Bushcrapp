import { useColorScheme } from "react-native";
import { themes, type Theme } from "@/theme/colors";

export const useTheme = (): Theme => themes[useColorScheme() === "dark" ? "dark" : "light"];
