import { useRef, useState } from "react";
import { Animated, PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";

type Props = { label: string; color: string; onConfirm: () => void | Promise<void>; dark?: boolean };

const KNOB = 46;
const PAD = 4;

/** Гулсуулж баталгаажуулах: жолоо барьж явахад андуурч дарахаас хамгаална */
export default function SwipeButton({ label, color, onConfirm, dark = false }: Props) {
  const x = useRef(new Animated.Value(0)).current;
  const width = useRef(0);
  const [done, setDone] = useState(false);
  // PanResponder нэг удаа үүсдэг тул хамгийн сүүлийн onConfirm-ийг ref-ээр уншина
  const confirm = useRef(onConfirm);
  confirm.current = onConfirm;
  const max = () => Math.max(1, width.current - KNOB - PAD * 2);

  const reset = () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => x.setValue(Math.max(0, Math.min(max(), g.dx))),
      onPanResponderRelease: async (_e, g) => {
        if (g.dx > max() * 0.85) {
          Animated.timing(x, { toValue: max(), duration: 80, useNativeDriver: false }).start();
          setDone(true);
          try {
            await confirm.current();
          } finally {
            setTimeout(() => {
              setDone(false);
              reset();
            }, 600);
          }
        } else reset();
      },
      onPanResponderTerminate: reset,
    }),
  ).current;

  return (
    <View
      style={[s.track, { backgroundColor: dark ? "rgba(255,255,255,0.1)" : color + "26" }]}
      onLayout={(e: LayoutChangeEvent) => (width.current = e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityActions={[{ name: "activate" }]}
      onAccessibilityAction={() => confirm.current()}
    >
      <Text style={[s.label, { color: dark ? "#fff" : color }]}>{done ? "✓" : label}</Text>
      <Animated.View {...pan.panHandlers} style={[s.knob, { backgroundColor: color, transform: [{ translateX: x }] }]}>
        <Text style={s.arrow}>›</Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  track: { height: KNOB + PAD * 2, borderRadius: 999, justifyContent: "center" },
  label: { textAlign: "center", fontWeight: "700", paddingLeft: KNOB },
  knob: { position: "absolute", left: PAD, top: PAD, width: KNOB, height: KNOB, borderRadius: KNOB / 2, alignItems: "center", justifyContent: "center" },
  arrow: { color: "#fff", fontSize: 26, fontWeight: "700", marginTop: -3 },
});
