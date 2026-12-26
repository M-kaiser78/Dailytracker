import { Fonts } from "@/constants/theme";
import { useColors } from "@/hooks/use-colors";

const systemFont = Fonts.sans ?? "sans-serif";
export const DISPLAY = {
  regular: systemFont,
  medium: systemFont,
  semibold: systemFont,
  bold: systemFont,
  italic: systemFont,
} as const;
export const FONT_FAMILY = { ...DISPLAY };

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
