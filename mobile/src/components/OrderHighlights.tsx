import React, { useEffect, useState } from "react";
import { Animated, Platform, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "../state/store";
import { Order } from "../types";
import { deliveryProgress } from "../delivery";
import { ProgressBar, StageIcon, TrackButton } from "./DeliveryTimeline";
import { Card, Row, Txt } from "./ui";
export function ActiveOrders() {
  const { state, t, active } = useStore();
  const [now, tick] = useState(() => Date.now());
  const recent = state.orders
    .map((order) => ({ order, p: deliveryProgress(order, now) }))
    .filter(({ p }) => p.elapsed < p.duration + 5);
  const count = recent.length;
  useEffect(() => {
    if (!count || !active) return;
    const id = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(id);
  }, [count, active]);
  if (!count) return null;
  return (
    <View style={{ gap: 10 }}>
      {recent.map(({ order, p }) => (
        <Card
          testID="active-order"
          key={order.id}
          style={{ gap: 8, padding: 14 }}
        >
          <Row style={{ flexWrap: "nowrap" }}>
            <StageIcon p={p} />
            <View style={{ flex: 1 }}>
              <Txt tone="muted" style={{ fontSize: 12 }}>
                {t(p.active ? "activeOrder" : "orderNumber")} ·{" "}
                {order.reference} · {t(order.mode)}
              </Txt>
              <Txt style={{ fontWeight: "700", fontSize: 16 }}>
                {t(p.stage)}
              </Txt>
            </View>
          </Row>
          <ProgressBar p={p} />
          <TrackButton order={order} />
        </Card>
      ))}
    </View>
  );
}
export function Arrival({ order }: { order: Order }) {
  const { user, theme, t, reducedMotion, rtl } = useStore();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    scale.setValue(0.6);
    const anim = Animated.spring(scale, {
      toValue: 1,
      tension: 90,
      friction: 6,
      useNativeDriver: Platform.OS !== "web",
    });
    anim.start();
    return () => anim.stop();
  }, [scale, reducedMotion]);
  return (
    <View
      testID="order-arrived"
      style={{ alignItems: "center", gap: 7, paddingTop: 4 }}
    >
      <Animated.View
        style={{
          backgroundColor: theme.gold,
          padding: 12,
          borderRadius: 44,
          transform: [{ scale }],
        }}
      >
        <Ionicons name="checkmark" size={40} color={theme.onGold} />
      </Animated.View>
      <Txt title style={{ textAlign: "center" }}>
        {user?.fullName
          ? user.fullName.split(" ")[0] + (rtl ? "، " : ", ")
          : ""}
        {t("arrival")}
      </Txt>
      <Txt style={{ fontWeight: "700" }}>
        {t("earned")} · {order.points} {t("points")}
      </Txt>
    </View>
  );
}
