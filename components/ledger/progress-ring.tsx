import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { usePalette } from "@/lib/palette";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Circular progress ring drawn like an ink stroke: starts at 12 o'clock and
 * animates smoothly to the new value.
 */
export function ProgressRing({
  progress,
  size = 76,
  stroke = 7,
  label,
  caption,
  color,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  label?: string;
  caption?: string;
  color?: string;
}) {
  const p = usePalette();
  // Starts at the initial value so the first paint doesn't animate from zero.
  const [value] = useState(() => new Animated.Value(Math.max(0, Math.min(1, progress))));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const to = Math.max(0, Math.min(1, progress));
    Animated.timing(value, {
      toValue: to,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, value]);

  const dashOffset = value.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={p.paperRule}
            strokeWidth={stroke}
            fill="none"
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color ?? p.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference}, ${circumference}`}
            strokeDashoffset={dashOffset}
          />
        </G>
      </Svg>
      <View style={{ alignItems: "center" }}>
        {label ? (
          <Animated.Text
            style={{
              fontFamily: p.display.semibold,
              fontSize: size * 0.27,
              color: p.foreground,
            }}
          >
            {label}
          </Animated.Text>
        ) : null}
        {caption ? <Animated.Text style={{ fontSize: 10, color: p.muted }}>{caption}</Animated.Text> : null}
      </View>
    </View>
  );
}
