import { BlurView } from "expo-blur";
import { GlassView } from "expo-glass-effect";
import { createContext, useContext, type ComponentRef, type RefObject } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import { usePalette } from "@/lib/palette";

export const GlassBackdropContext = createContext<RefObject<ComponentRef<typeof View> | null> | null>(null);

type GlassSurfaceProps = ViewProps & {
  children?: React.ReactNode;
  intensity?: number;
  borderRadius?: number;
  nativeGlass?: boolean;
};

/** Theme-aware glass surface; native Liquid Glass is opt-in for compact controls on iOS. */
export function GlassSurface({
  children,
  intensity = 34,
  borderRadius = 24,
  nativeGlass = false,
  style,
  ...props
}: GlassSurfaceProps) {
  const p = usePalette();
  const blurTarget = useContext(GlassBackdropContext);
  const useNativeGlass = nativeGlass && Platform.OS === "ios";
  const androidBlurProps =
    Platform.OS === "android" && blurTarget
      ? { blurTarget, blurMethod: "dimezisBlurViewSdk31Plus" as const }
      : {};

  return (
    <View
      {...props}
      style={[
        styles.surface,
        {
          backgroundColor: p.glassFill,
          borderColor: p.glassBorder,
          borderRadius,
        },
        style,
      ]}
    >
      {useNativeGlass ? (
        <GlassView
          pointerEvents="none"
          glassEffectStyle="regular"
          colorScheme={p.isDark ? "dark" : "light"}
          tintColor={p.glassAccent}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      ) : (
        <BlurView
          intensity={intensity}
          tint={p.isDark ? "dark" : "light"}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
          {...androidBlurProps}
        />
      )}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: p.glassVeil, borderRadius }]}
      />
      <View
        pointerEvents="none"
        style={[styles.highlight, { backgroundColor: p.glassHighlight }]}
      />
      {children}
    </View>
  );
}

export function GlassChip({
  label,
  selected,
  onPress,
  style,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [style, { opacity: pressed ? 0.82 : 1 }]}
    >
      <GlassSurface
        pointerEvents="none"
        nativeGlass
        intensity={20}
        borderRadius={16}
        style={[
          styles.chip,
          {
            backgroundColor: selected ? p.primary : p.glassFill,
            borderColor: selected ? p.primary : p.glassBorder,
          },
        ]}
      >
        <Text style={{ color: selected ? "#FFFFFF" : p.foreground, fontSize: 13, fontWeight: "600" }}>
          {label}
        </Text>
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    position: "relative",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
  highlight: {
    position: "absolute",
    left: 12,
    right: 12,
    top: 0,
    height: StyleSheet.hairlineWidth * 1.5,
    borderRadius: 2,
  },
  chip: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
