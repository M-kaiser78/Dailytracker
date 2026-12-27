import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { BlurTargetView } from "expo-blur";
import { Tabs } from "expo-router";
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthGate } from "@/components/auth-gate";
import { GlassBackdropContext, GlassSurface } from "@/components/ledger/glass";
import { HapticTab } from "@/components/haptic-tab";
import { SelectedDateProvider } from "@/context/selected-date";
import { usePalette } from "@/lib/palette";

type IconName = ComponentProps<typeof MaterialIcons>["name"];

const LABEL_WIDTH: Record<string, number> = {
  Today: 33,
  History: 39,
  Insights: 43,
  You: 23,
};

function NamePillTabIcon({
  name,
  label,
  color,
  focused,
}: {
  name: IconName;
  label: string;
  color: string;
  focused: boolean;
}) {
  const p = usePalette();
  const targetWidth = 18 + 5 + (LABEL_WIDTH[label] ?? label.length * 6) + 14;
  const [width] = useState(() => new Animated.Value(focused ? targetWidth : 36));
  const [labelOpacity] = useState(() => new Animated.Value(focused ? 1 : 0));

  useEffect(() => {
    Animated.parallel([
      Animated.spring(width, {
        toValue: focused ? targetWidth : 36,
        stiffness: 270,
        damping: 25,
        mass: 0.72,
        useNativeDriver: false,
      }),
      Animated.timing(labelOpacity, {
        toValue: focused ? 1 : 0,
        duration: focused ? 120 : 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, [focused, labelOpacity, targetWidth, width]);

  return (
    <Animated.View
      style={[
        styles.namePill,
        {
          width,
          backgroundColor: focused ? p.activeTabFill : "transparent",
          borderColor: focused ? p.glassBorder : "transparent",
        },
      ]}
    >
      <MaterialIcons name={name} size={19} color={color} />
      {focused ? (
        <Animated.Text
          numberOfLines={1}
          style={[styles.nameLabel, { color, opacity: labelOpacity }]}
        >
          {label}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

function LiquidTabBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <GlassSurface intensity={44} borderRadius={27} style={styles.barGlass} />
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
                tabBarShowLabel: false,
                tabBarIconStyle: { marginTop: 0, marginBottom: 0 },
                tabBarItemStyle: {
                  borderRadius: 22,
                  marginHorizontal: 1,
                  marginVertical: 3,
                  alignItems: "center",
                  justifyContent: "center",
                },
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
                  tabBarAccessibilityLabel: "Today",
                  tabBarIcon: ({ color, focused }) => (
                    <NamePillTabIcon name="wb-sunny" label="Today" color={color as string} focused={focused} />
                  ),
                }}
              />
              <Tabs.Screen
                name="history"
                options={{
                  title: "History",
                  tabBarAccessibilityLabel: "History",
                  tabBarIcon: ({ color, focused }) => (
                    <NamePillTabIcon name="calendar-month" label="History" color={color as string} focused={focused} />
                  ),
                }}
              />
              <Tabs.Screen
                name="insights"
                options={{
                  title: "Insights",
                  tabBarAccessibilityLabel: "Insights",
                  tabBarIcon: ({ color, focused }) => (
                    <NamePillTabIcon name="insights" label="Insights" color={color as string} focused={focused} />
                  ),
                }}
              />
              <Tabs.Screen
                name="settings"
                options={{
                  title: "You",
                  tabBarAccessibilityLabel: "You",
                  tabBarIcon: ({ color, focused }) => (
                    <NamePillTabIcon name="person-outline" label="You" color={color as string} focused={focused} />
                  ),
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
  namePill: {
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    overflow: "hidden",
  },
  nameLabel: { fontSize: 11, fontWeight: "600", includeFontPadding: false },
  orb: { position: "absolute", borderRadius: 200 },
  coolOrb: { width: 310, height: 310, top: -145, right: -95 },
  lilacOrb: { width: 250, height: 250, bottom: 60, left: -150 },
});
