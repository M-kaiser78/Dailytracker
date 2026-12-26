import { Fonts } from "@/constants/theme";
import { useColors } from "@/hooks/use-colors";

export const DISPLAY = {
  regular: "Fraunces_400Regular",
  medium: "Fraunces_500Medium",
  semibold: "Fraunces_600SemiBold",
  bold: "Fraunces_700Bold",
  italic: "Fraunces_400Regular_Italic",
} as const;

export const FONT_FAMILY = {
  regular: "Fraunces_400Regular",
  medium: "Fraunces_500Medium",
  semibold: "Fraunces_600SemiBold",
  bold: "Fraunces_700Bold",
  italic: "Fraunces_400Regular_Italic",
};

/** Accent tints that are not part of the base token set. */
export function usePalette() {
  const colors = useColors();
  return {
    ...colors,
    fonts: Fonts,
    display: DISPLAY,
    coralSoft: colors.primary + "1F",
    inkSoft: colors.foreground + "0F",
    paperRule: colors.foreground + "1A",
  };
}
