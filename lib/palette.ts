import { Fonts } from "@/constants/theme";
import { useColors } from "@/hooks/use-colors";
import { useThemeContext } from "@/lib/theme-provider";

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
  const { colorScheme } = useThemeContext();
  const colors = useColors(colorScheme);
  const isDark = colorScheme === "dark";
  return {
    ...colors,
    fonts: Fonts,
    display: DISPLAY,
    isDark,
    glassFill: isDark ? "rgba(28, 28, 30, 0.82)" : "rgba(255, 255, 255, 0.74)",
    glassVeil: isDark ? "rgba(255, 255, 255, 0.025)" : "rgba(255, 255, 255, 0.12)",
    glassBorder: isDark ? "rgba(255, 255, 255, 0.22)" : "rgba(60, 60, 67, 0.16)",
    glassHighlight: isDark ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.82)",
    glassAccent: isDark ? "rgba(10, 132, 255, 0.24)" : "rgba(0, 122, 255, 0.14)",
    activeTabFill: isDark ? "rgba(120, 120, 128, 0.32)" : "rgba(0, 122, 255, 0.14)",
    ambientCool: isDark ? "rgba(10, 132, 255, 0.16)" : "rgba(0, 122, 255, 0.10)",
    ambientLilac: isDark ? "rgba(145, 110, 255, 0.11)" : "rgba(146, 112, 255, 0.08)",
    coralSoft: colors.primary + "1F",
    inkSoft: colors.foreground + "0F",
    paperRule: colors.foreground + "1A",
  };
}
