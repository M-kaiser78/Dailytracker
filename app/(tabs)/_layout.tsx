import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { BlurTargetView } from "expo-blur";
import { Tabs } from "expo-router";
import { useRef, type ComponentRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthGate } from "@/components/auth-gate";
import { GlassBackdropContext, GlassSurface } from "@/components/ledger/glass";
import { HapticTab } from "@/components/haptic-tab";
import { SelectedDateProvider } from "@/context/selected-date";
import { usePalette } from "@/lib/palette";

function LiquidTabBackground() {
  return (
    <GlassSurface
      pointerEvents="none"
      intensity={48}
      borderRadius={30}
      style={styles.barGlass}
    />
  );
}

export default function TabLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const backdropRef = useRef<ComponentRef<typeof View>>(null);
  const barBottom = Platform.OS === "web" ? 12 : Math.max(insets.bottom + 8, 16);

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
                tabBarActiveBackgroundColor: p.glassAccent,
                headerShown: false,
                tabBarButton: HapticTab,
                tabBarBackground: () => <LiquidTabBackground />,
                tabBarLabelStyle: { fontSize: 10, fontWeight: "600", letterSpacing: 0.2 },
                tabBarItemStyle: { borderRadius: 20, marginHorizontal: 2, marginVertical: 4 },
                tabBarStyle: {
                  position: "absolute",
                  left: 14,
                  right: 14,
                  bottom: barBottom,
                  height: 68,
                  paddingTop: 7,
                  paddingBottom: 7,
                  paddingHorizontal: 5,
                  backgroundColor: "transparent",
                  borderTopWidth: 0,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: p.glassBorder,
                  borderRadius: 30,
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
                  tabBarIcon: ({ color }) => <MaterialIcons name="wb-sunny" size={21} color={color as string} />,
                }}
              />
              <Tabs.Screen
                name="history"
                options={{
                  title: "History",
                  tabBarIcon: ({ color }) => <MaterialIcons name="calendar-month" size={21} color={color as string} />,
                }}
              />
              <Tabs.Screen
                name="insights"
                options={{
                  title: "Insights",
                  tabBarIcon: ({ color }) => <MaterialIcons name="insights" size={21} color={color as string} />,
                }}
              />
              <Tabs.Screen
                name="settings"
                options={{
                  title: "You",
                  tabBarIcon: ({ color }) => <MaterialIcons name="person-outline" size={21} color={color as string} />,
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
  barGlass: { ...StyleSheet.absoluteFill, borderRadius: 30 },
  orb: { position: "absolute", borderRadius: 200 },
  coolOrb: { width: 310, height: 310, top: -145, right: -95 },
  lilacOrb: { width: 250, height: 250, bottom: 60, left: -150 },
});
