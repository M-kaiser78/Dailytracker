import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { BlurTargetView } from "expo-blur";
import { Tabs } from "expo-router/js-tabs";
import { useRef, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";

import { GlassBackdropContext } from "@/components/ledger/glass";
import { LiquidTabBar } from "@/components/ledger/liquid-tab-bar";
import { SelectedDateProvider } from "@/context/selected-date";
import { usePalette } from "@/lib/palette";

export default function TabLayout() {
  const p = usePalette();
  const backdropRef = useRef<ComponentRef<typeof View>>(null);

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
        <SelectedDateProvider>
          <Tabs
            tabBar={(props) => <LiquidTabBar {...props} />}
            screenOptions={{ headerShown: false }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: "Today",
                tabBarAccessibilityLabel: "Today",
                tabBarIcon: ({ color }) => (
                  <MaterialIcons name="wb-sunny" size={20} color={color as string} />
                ),
              }}
            />
            <Tabs.Screen
              name="money"
              options={{
                title: "Money",
                tabBarAccessibilityLabel: "Money",
                tabBarIcon: ({ color }) => (
                  <MaterialIcons name="credit-card" size={20} color={color as string} />
                ),
              }}
            />
            <Tabs.Screen
              name="history"
              options={{
                title: "History",
                tabBarAccessibilityLabel: "History",
                tabBarIcon: ({ color }) => (
                  <MaterialIcons name="calendar-month" size={20} color={color as string} />
                ),
              }}
            />
            <Tabs.Screen
              name="insights"
              options={{
                title: "Insights",
                tabBarAccessibilityLabel: "Insights",
                tabBarIcon: ({ color }) => (
                  <MaterialIcons name="insights" size={20} color={color as string} />
                ),
              }}
            />
            <Tabs.Screen
              name="settings"
              options={{
                title: "You",
                tabBarAccessibilityLabel: "You",
                tabBarIcon: ({ color }) => (
                  <MaterialIcons name="person-outline" size={20} color={color as string} />
                ),
              }}
            />
          </Tabs>
        </SelectedDateProvider>
      </GlassBackdropContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  orb: { position: "absolute", borderRadius: 200 },
  coolOrb: { width: 310, height: 310, top: -145, right: -95 },
  lilacOrb: { width: 250, height: 250, bottom: 60, left: -150 },
});
