import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassBackdropContext } from "@/components/ledger/glass";
import { GlassView } from "expo-glass-effect";

const ACTIVE_BLUE = "#60A5FA";
const INACTIVE_WHITE = "rgba(255, 255, 255, 0.65)";
const PILL_FILL = "rgba(255, 255, 255, 0.14)";
const DRAG_PILL_FILL = "rgba(255, 255, 255, 0.20)";
const PILL_BORDER = "rgba(255, 255, 255, 0.25)";
const DRAG_PILL_BORDER = "rgba(255, 255, 255, 0.35)";
const BAR_FILL = "rgba(44, 44, 48, 0.52)";
const BAR_BORDER = "rgba(255, 255, 255, 0.24)";
const SPRING = { damping: 20, stiffness: 260, mass: 0.72 } as const;

export function LiquidTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const blurTarget = useContext(GlassBackdropContext);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const slotWidth = useSharedValue(0);
  const dragIndex = useSharedValue(state.index);
  const indicatorX = useSharedValue(4);
  const dragScale = useSharedValue(1);
  const dragGlow = useSharedValue(0);
  const dragEnded = useSharedValue(false);
  const count = state.routes.length;
  const focusedIndex = previewIndex ?? state.index;
  const androidBlurProps = Platform.OS === "android" && blurTarget
    ? { blurTarget, blurMethod: "dimezisBlurViewSdk31Plus" as const }
    : {};

  useEffect(() => {
    const width = slotWidth.get();
    if (width > 0) {
      indicatorX.set(withSpring(4 + state.index * width, SPRING));
    }
    dragIndex.set(state.index);
  }, [dragIndex, indicatorX, slotWidth, state.index]);

  const selectTab = useCallback((index: number) => {
    const route = state.routes[index];
    if (!route) return false;
    const event = emitter.emit({
      type: "tabPress",
      target: route.key,
      canPreventDefault: true,
    });
    if (index === state.index) return true;
    if (event.defaultPrevented) return false;
    navigateToTab(route.key);
    return true;
  }, [emitter, navigateToTab, state.index, state.routes]);

  const finishDrag = useCallback((index: number) => {
    if (!selectTab(index)) {
      const width = slotWidth.get();
      indicatorX.set(withSpring(4 + state.index * width, SPRING));
    }
    setPreviewIndex(null);
  }, [selectTab, slotWidth, indicatorX, state.index]);

  const previewTab = useCallback((index: number) => {
    setPreviewIndex(index);
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    const nextSlotWidth = Math.max((width - 8) / count, 0);
    slotWidth.set(nextSlotWidth);
    dragIndex.set(state.index);
    indicatorX.set(withSpring(4 + state.index * nextSlotWidth, SPRING));
  }, [count, dragIndex, indicatorX, slotWidth, state.index]);

  const gesture = useMemo(() => Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-14, 14])
    .onBegin(() => {
      dragIndex.set(state.index);
      dragEnded.set(false);
    })
    .onStart(() => {
      dragScale.set(withSpring(1.04, SPRING));
      dragGlow.set(withTiming(1, { duration: 140 }));
    })
    .onUpdate((event) => {
      const width = slotWidth.get();
      if (width <= 0) return;
      const slot = Math.min(count - 1, Math.max(0, Math.floor((event.x - 4) / width)));
      if (slot === dragIndex.get()) return;
      dragIndex.set(slot);
      indicatorX.set(withSpring(4 + slot * width, SPRING));
      runOnJS(previewTab)(slot);
    })
    .onEnd(() => {
      dragEnded.set(true);
      runOnJS(finishDrag)(dragIndex.get());
    })
    .onFinalize(() => {
      dragScale.set(withSpring(1, SPRING));
      dragGlow.set(withTiming(0, { duration: 160 }));
      if (!dragEnded.get()) {
        const width = slotWidth.get();
        indicatorX.set(withSpring(4 + state.index * width, SPRING));
        runOnJS(setPreviewIndex)(null);
      }
    }), [count, dragEnded, dragGlow, dragIndex, dragScale, finishDrag, indicatorX, previewTab, slotWidth, state.index]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: slotWidth.get(),
    backgroundColor: interpolateColor(
      dragGlow.get(),
      [0, 1],
      [PILL_FILL, DRAG_PILL_FILL],
    ),
    borderColor: interpolateColor(
      dragGlow.get(),
      [0, 1],
      [PILL_BORDER, DRAG_PILL_BORDER],
    ),
    transform: [
      { translateX: indicatorX.get() },
      { scale: dragScale.get() },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        onLayout={onLayout}
        accessibilityRole="tablist"
        style={[styles.shadow, { bottom: Math.max(insets.bottom, 12) }]}
      >
        <View style={styles.surface}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Platform.OS === "ios" ? (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                isInteractive
                colorScheme="dark"
                tintColor={BAR_FILL}
                style={styles.blur}
              />
            ) : (
              <BlurView
                intensity={50}
                tint="dark"
                style={styles.blur}
                {...androidBlurProps}
              />
            )}
            <View
              style={[
                StyleSheet.absoluteFill,
                styles.darkTint,
                Platform.OS === "ios" ? styles.iosTint : null,
              ]}
            />
          </View>
          <Animated.View pointerEvents="none" style={[styles.indicator, indicatorStyle]}>
            {Platform.OS === "ios" ? (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                isInteractive
                colorScheme="dark"
                tintColor={PILL_FILL}
                style={styles.indicatorGlass}
              />
            ) : null}
          </Animated.View>
          <View style={styles.itemsRow}>
            {state.routes.map((route, index) => {
              const options = descriptors[route.key].options;
              const label = typeof options.tabBarLabel === "string"
                ? options.tabBarLabel
                : options.title ?? route.name;
              const focused = focusedIndex === index;
              const color = focused ? ACTIVE_BLUE : INACTIVE_WHITE;
              const icon = options.tabBarIcon?.({ focused, color, size: 20 }) as ReactNode;
              const accessibilityLabel = options.tabBarAccessibilityLabel ?? label;

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityLabel={accessibilityLabel}
                  accessibilityState={{ selected: focused }}
                  onPress={() => selectTab(index)}
                  style={styles.tabItem}
                >
                  <View style={styles.tabContent}>
                    {icon}
                    <Text numberOfLines={1} style={[styles.tabLabel, { color }]}>
                      {label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View pointerEvents="none" style={styles.borderOverlay} />
          <View pointerEvents="none" style={styles.topRim} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  shadow: {
    position: "absolute",
    left: 18,
    right: 18,
    height: 62,
    borderRadius: 31,
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  surface: {
    flex: 1,
    borderRadius: 31,
    overflow: "hidden",
    padding: 4,
  },
  blur: { ...StyleSheet.absoluteFill, borderRadius: 31 },
  darkTint: { backgroundColor: BAR_FILL, borderRadius: 31 },
  iosTint: { backgroundColor: "rgba(44, 44, 48, 0.14)", borderRadius: 31 },
  indicator: {
    position: "absolute",
    top: 4,
    left: 0,
    height: 54,
    borderRadius: 27,
    backgroundColor: PILL_FILL,
    borderWidth: 0.75,
    borderColor: PILL_BORDER,
    overflow: "hidden",
  },
  indicatorGlass: { ...StyleSheet.absoluteFill, borderRadius: 27 },
  itemsRow: { flex: 1, flexDirection: "row" },
  tabItem: {
    flex: 1,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 27,
  },
  tabContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: "500",
    lineHeight: 12,
    includeFontPadding: false,
  },
  borderOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 31,
    borderWidth: 1,
    borderColor: BAR_BORDER,
  },
  topRim: {
    position: "absolute",
    top: 1,
    left: 20,
    right: 20,
    height: 1,
    borderRadius: 1,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
});
