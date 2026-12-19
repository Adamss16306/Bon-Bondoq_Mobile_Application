import React, { useEffect, useState, useRef } from "react";
import { Pressable } from "react-native";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { deliveryProgress, Stage, stageIcons } from "../delivery";
import { useStore } from "../state/store";
import { Row, Txt } from "../components/ui";
const copy = {
  trackConfirmed: "noticeConfirmed",
  trackPreparing: "noticePreparing",
  trackPacking: "noticePacking",
  pickupPacking: "pickupPacking",
  trackWay: "trackWay",
  trackNear: "noticeNear",
  trackDelivered: "noticeDelivered",
  trackReady: "trackReady",
} as const;
type Event = { id: string; stage: Stage; reference: string };
// In-app only. The per-account cursor contains no receipt or profile details.
export function OrderNotices({ account }: { account: string }) {
  const { state, t, theme, user, rtl } = useStore();
  const [event, show] = useState<Event | null>(null);
  const seen = useRef<Record<string, number> | null>(null);
  const { orders } = state;
  useEffect(() => {
    if (!orders.length) return;
    const key = "bb-order-stages:" + account;
    let stopped = false,
      handle: ReturnType<typeof setTimeout> | undefined;
    function check() {
      if (stopped || !seen.current) return;
      const now = Date.now(),
        cursor = seen.current;
      let changed = false,
        active = false,
        upcoming = false;
      for (const order of orders) {
        const p = deliveryProgress(order, now),
          last = cursor[order.id];
        active ||= p.active;
        if (last !== undefined && p.index <= last) continue;
        // Suppress old history on first install. Only queue the latest state per order.
        if (!p.active && last === undefined && p.elapsed > p.duration + 5)
          continue;
        if (event) {
          upcoming = true;
          continue;
        }
        cursor[order.id] = p.index;
        changed = true;
        show({ id: order.id, stage: p.stage, reference: order.reference });
        break;
      }
      if (changed)
        void AsyncStorage.setItem(key, JSON.stringify(cursor)).catch(() => {});
      if (active || upcoming) handle = setTimeout(check, 300);
    }
    async function start() {
      if (!seen.current) {
        try {
          const stored = JSON.parse((await AsyncStorage.getItem(key)) ?? "{}");
          if (!stopped)
            seen.current = stored && typeof stored === "object" ? stored : {};
        } catch {
          if (!stopped) seen.current = {};
        }
      }
      check();
    }
    void start();
    return () => {
      stopped = true;
      clearTimeout(handle);
    };
  }, [account, orders, event]);
  useEffect(() => {
    if (event) {
      const id = setTimeout(() => show(null), 3200);
      return () => clearTimeout(id);
    }
  }, [event]);
  if (!event) return null;
  const name = user?.fullName?.trim().split(/\s+/)[0];
  const greeting =
    event.stage === "trackConfirmed" && name
      ? (rtl ? " يا " : ", ") + name + "!"
      : "";
  return (
    <Pressable
      testID="order-notice"
      accessibilityRole="button"
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: theme.selected,
        paddingHorizontal: 18,
        paddingVertical: 9,
        minHeight: 46,
        justifyContent: "center",
      }}
      onPress={() => {
        show(null);
        router.navigate({
          pathname: "/tracking/[id]",
          params: { id: event.id },
        });
      }}
    >
      <Row style={{ flexWrap: "nowrap" }}>
        <Ionicons name={stageIcons[event.stage]} color={theme.text} size={21} />
        <Txt style={{ flex: 1, fontWeight: "700" }}>
          {t(copy[event.stage])}
          {greeting} · {event.reference}
        </Txt>
        <Ionicons
          name={rtl ? "chevron-back" : "chevron-forward"}
          color={theme.text}
          size={17}
        />
      </Row>
    </Pressable>
  );
}
