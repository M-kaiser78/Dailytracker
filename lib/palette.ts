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
    glassFill: isDark ? "rgba(28, 28, 30, 0.96)" : "rgba(255, 255, 255, 0.68)",
    glassVeil: isDark ? "rgba(255, 255, 255, 0.015)" : "rgba(255, 255, 255, 0.20)",
    glassBorder: isDark ? "rgba(255, 255, 255, 0.18)" : "rgba(255, 255, 255, 0.88)",
    glassHighlight: isDark ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.90)",
    glassAccent: isDark ? "rgba(10, 132, 255, 0.24)" : "rgba(0, 122, 255, 0.14)",
    activeTabFill: isDark ? "rgba(120, 120, 128, 0.32)" : "rgba(0, 122, 255, 0.14)",
    ambientCool: isDark ? "rgba(10, 132, 255, 0.16)" : "rgba(0, 122, 255, 0.10)",
    ambientLilac: isDark ? "rgba(145, 110, 255, 0.11)" : "rgba(146, 112, 255, 0.08)",
    coralSoft: colors.primary + "1F",
    inkSoft: colors.foreground + "0F",
    paperRule: colors.foreground + "1A",
  };
}
