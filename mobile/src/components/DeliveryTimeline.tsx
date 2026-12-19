import React, { useEffect, useState } from "react";
import { Animated, AppState, Platform, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Order } from "../types";
import { deliveryProgress, stageIcons } from "../delivery";
import { useStore } from "../state/store";
import { Button, Row, Txt } from "./ui";
export type Progress = ReturnType<typeof deliveryProgress>;
export function useProgress(order: Order) {
  const [now, tick] = useState(() => Date.now());
  const p = deliveryProgress(order, now);
  useEffect(() => {
    if (!p.active) return;
    const update = () => tick(Date.now());
    const id = setInterval(update, 500);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") update();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [p.active, order.createdAt]);
  return p;
}
export function TrackButton({ order }: { order: Order }) {
  const { t } = useStore();
  return (
    <Button
      icon="location-outline"
      secondary
      label={t("trackTitle")}
      onPress={() =>
        router.push({ pathname: "/tracking/[id]", params: { id: order.id } })
      }
    />
  );
}
export function OrderStatus({ order }: { order: Order }) {
  const p = useProgress(order);
  const { t } = useStore();
  return <Txt style={{ fontWeight: "700" }}>{t(p.stage)}</Txt>;
}
export function ProgressBar({ p }: { p: Progress }) {
  const { theme, reducedMotion, rtl, t } = useStore();
  const [progress] = useState(() => new Animated.Value(p.fraction));
  useEffect(() => {
    if (reducedMotion || !p.active) {
      progress.setValue(p.fraction);
      return;
    }
    const a = Animated.timing(progress, {
      toValue: p.fraction,
      duration: 480,
      useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [progress, reducedMotion, p.fraction, p.active]);
  return (
    <View style={{ gap: 6 }}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t(p.stage)}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.floor(p.fraction * 100),
        }}
        style={{
          height: 6,
          borderRadius: 8,
          backgroundColor: theme.border,
          alignItems: rtl ? "flex-end" : "flex-start",
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: 6,
            borderRadius: 8,
            backgroundColor: theme.gold,
            width: progress.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          }}
        />
      </View>
      {p.active && (
        <Txt tone="muted">
          {p.remaining} {t("secondsLeft")}
        </Txt>
      )}
    </View>
  );
}
export function StageIcon({ p }: { p: Progress }) {
  const { theme, reducedMotion } = useStore();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion || !p.active) {
      scale.setValue(1);
      return;
    }
    const pulse = (toValue: number) =>
      Animated.timing(scale, {
        toValue,
        duration: 900,
        useNativeDriver: Platform.OS !== "web",
      });
    const loop = Animated.loop(Animated.sequence([pulse(1.09), pulse(1)]));
    loop.start();
    return () => loop.stop();
  }, [scale, reducedMotion, p.active]);
  return (
    <Animated.View
      style={{
        transform: [{ scale }],
        backgroundColor: theme.selected,
        borderRadius: 30,
        padding: 10,
      }}
    >
      <Ionicons name={stageIcons[p.stage]} size={24} color={theme.text} />
    </Animated.View>
  );
}
export function DeliveryTimeline({ order }: { order: Order }) {
  const p = useProgress(order);
  const { t, theme, rtl } = useStore();
  return (
    <View testID="delivery-timeline" style={{ gap: 5 }}>
      {p.stages.map((stage, i) => {
        const done = i < p.index || !p.active,
          current = i === p.index;
        return (
          <Row
            key={stage}
            style={{
              flexWrap: "nowrap",
              backgroundColor: current ? theme.selected : undefined,
              padding: 8,
              borderRadius: 15,
            }}
          >
            <Ionicons
              name={stageIcons[stage]}
              size={21}
              color={i <= p.index ? theme.text : theme.muted}
            />
            <Txt
              style={{
                flex: 1,
                color: i <= p.index ? theme.text : theme.muted,
                fontWeight: current ? "700" : "400",
              }}
            >
              {t(stage)}
            </Txt>
            <Ionicons
              name={
                done
                  ? "checkmark-circle"
                  : current
                    ? rtl
                      ? "caret-back"
                      : "caret-forward"
                    : "ellipse-outline"
              }
              size={18}
              color={done ? theme.text : theme.muted}
            />
          </Row>
        );
      })}
      <Txt tone="muted">
        {t(order.mode !== "pickup" ? "simulation" : "pickupSimulation")}
      </Txt>
    </View>
  );
}
