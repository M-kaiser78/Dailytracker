import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { BlurTargetView } from "expo-blur";
import { Tabs } from "expo-router";
import { useNavigationState } from "expo-router/react-navigation";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Animated, Platform, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthGate } from "@/components/auth-gate";
import { GlassBackdropContext, GlassSurface } from "@/components/ledger/glass";
import { HapticTab } from "@/components/haptic-tab";
import { SelectedDateProvider } from "@/context/selected-date";
import { usePalette } from "@/lib/palette";

function LiquidTabBackground() {
  const p = usePalette();
  const activeIndex = useNavigationState((state) => state.index);
  const [slideX] = useState(() => new Animated.Value(0));
  const [barWidth, setBarWidth] = useState(0);
  const slotWidth = Math.max((barWidth - 8) / 4, 0);

  useEffect(() => {
    if (slotWidth <= 0) return;
    Animated.spring(slideX, {
      toValue: activeIndex * slotWidth,
      stiffness: 250,
      damping: 25,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, slideX, slotWidth]);

  const onLayout = (event: LayoutChangeEvent) => setBarWidth(event.nativeEvent.layout.width);

  return (
    <View pointerEvents="none" onLayout={onLayout} style={StyleSheet.absoluteFill}>
      <GlassSurface intensity={44} borderRadius={27} style={styles.barGlass} />
      <Animated.View
        style={[
          styles.slider,
          { width: Math.max(slotWidth - 4, 0), transform: [{ translateX: slideX }] },
        ]}
      >
        <GlassSurface
          intensity={28}
          borderRadius={23}
          style={[styles.sliderGlass, { backgroundColor: p.activeTabFill, borderColor: p.glassBorder }]}
        />
      </Animated.View>
    </View>
  );
}

export default function TabLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const backdropRef = useRef<ComponentRef<typeof View>>(null);
  const barBottom = Platform.OS === "web" ? 12 : Math.max(insets.bottom + 6, 14);

  return (
    <View style={[styles.root, { backgroundColor: p.background }]}>
      <BlurTargetView
        ref={backdropRef}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: p.background }]}>
          <View style={[styles.orb, styles.coolOrb, { backgroundColor: p.ambientCool }]} />
          <View style={[styles.orb, styles.lilacOrb, { backgroundColor: p.ambientLilac }]} />
        </View>
      </BlurTargetView>
      <GlassBackdropContext.Provider value={backdropRef}>
        <AuthGate>
          <SelectedDateProvider>
            <Tabs
              screenOptions={{
                tabBarActiveTintColor: p.primary,
                tabBarInactiveTintColor: p.muted,
                headerShown: false,
                tabBarButton: HapticTab,
                tabBarBackground: () => <LiquidTabBackground />,
                tabBarLabelStyle: { fontSize: 10, fontWeight: "600", letterSpacing: 0.1 },
                tabBarItemStyle: { borderRadius: 20, marginHorizontal: 2, marginVertical: 3 },
                tabBarStyle: {
                  position: "absolute",
                  left: 18,
                  right: 18,
                  bottom: barBottom,
                  height: 60,
                  paddingTop: 4,
                  paddingBottom: 4,
                  paddingHorizontal: 4,
                  backgroundColor: "transparent",
                  borderTopWidth: 0,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: p.glassBorder,
                  borderRadius: 27,
                  overflow: "hidden",
                  elevation: 10,
                  shadowColor: p.isDark ? "#000000" : "#64748B",
                  shadowOpacity: p.isDark ? 0.28 : 0.14,
                  shadowRadius: 18,
                  shadowOffset: { width: 0, height: 8 },
                },
              }}
            >
              <Tabs.Screen
                name="index"
                options={{
                  title: "Today",
                  tabBarIcon: ({ color }) => <MaterialIcons name="wb-sunny" size={20} color={color as string} />,
                }}
              />
              <Tabs.Screen
                name="history"
                options={{
                  title: "History",
                  tabBarIcon: ({ color }) => <MaterialIcons name="calendar-month" size={20} color={color as string} />,
                }}
              />
              <Tabs.Screen
                name="insights"
                options={{
                  title: "Insights",
                  tabBarIcon: ({ color }) => <MaterialIcons name="insights" size={20} color={color as string} />,
                }}
              />
              <Tabs.Screen
                name="settings"
                options={{
                  title: "You",
                  tabBarIcon: ({ color }) => <MaterialIcons name="person-outline" size={20} color={color as string} />,
                }}
              />
            </Tabs>
          </SelectedDateProvider>
        </AuthGate>
      </GlassBackdropContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  barGlass: { ...StyleSheet.absoluteFill, borderRadius: 27 },
  slider: { position: "absolute", left: 4, top: 4, height: 50 },
  sliderGlass: { ...StyleSheet.absoluteFill, borderRadius: 23 },
  orb: { position: "absolute", borderRadius: 200 },
  coolOrb: { width: 310, height: 310, top: -145, right: -95 },
  lilacOrb: { width: 250, height: 250, bottom: 60, left: -150 },
});
