import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { logo } from "../assets";
import { rewardPackage } from "../data/catalog";
import { addReward, reservedPoints } from "../domain";
import { euro } from "../i18n";
import { useStore } from "../state/store";
import { Button, Card, Row, Txt } from "../components/ui";

export function RewardsScreen() {
  const { state, update, notify, t, theme, reducedMotion } = useStore();
  const [motion] = useState(() => new Animated.Value(0));
  const [ring, setRing] = useState(0);
  useEffect(() => {
    const id = motion.addListener(({ value }) => setRing(value));
    return () => motion.removeListener(id);
  }, [motion]);
  const busy = useRef(false);
  const [animating, setAnimating] = useState(false);
  useEffect(() => () => motion.stopAnimation(), [motion]);
  const reserved = reservedPoints(state.cart),
    available = state.points - reserved;
  const inCart = state.cart.some((x) => x.productId === rewardPackage.id);
  function redeemPackage() {
    if (busy.current || inCart || available < 500) return;
    busy.current = true;
    const finish = () => {
      update((s) => {
        const result = addReward(s);
        notify(t(result.issue ?? "rewardInCart"));
        return result.state;
      });
      busy.current = false;
      setAnimating(false);
    };
    if (reducedMotion) {
      finish();
      return;
    }
    setAnimating(true);
    motion.setValue(0);
    Animated.timing(motion, {
      toValue: 1,
      duration: 650,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) finish();
      else {
        busy.current = false;
      }
    });
  }
  return (
    <View style={{ gap: 18 }}>
      <Button
        label={t("scanReceipt")}
        icon="qr-code-outline"
        onPress={() => router.push("/scan")}
      />
      <Card>
        <Txt title>
          {state.points} {t("points")}
        </Txt>
        <Txt>
          {t("rewardReserved")}: {reserved}
        </Txt>
      </Card>
      <Card>
        <Animated.View
          style={{
            alignSelf: "center",
            width: 164,
            height: 164,
            transform: [
              {
                translateY: motion.interpolate({
                  inputRange: [0, 0.45, 1],
                  outputRange: [0, -12, 0],
                }),
              },
            ],
          }}
        >
          <Image
            source={logo}
            accessibilityLabel="Bon & Bondoq"
            style={{
              width: 116,
              height: 116,
              borderRadius: 25,
              position: "absolute",
              top: 24,
              left: 24,
            }}
          />
          <Svg width={164} height={164} style={{ position: "absolute" }}>
            <Circle
              cx={82}
              cy={82}
              r={77}
              fill="none"
              stroke={theme.gold}
              strokeWidth={3}
              strokeDasharray="484"
              strokeDashoffset={484 * (1 - ring)}
              transform="rotate(-90 82 82)"
            />
          </Svg>
        </Animated.View>
        <Txt title>{rewardPackage.name[state.language]}</Txt>
        <Txt tone="muted">{t("packageInfo")}</Txt>
        <Row>
          <Txt>500 {t("points")}</Txt>
          <Txt>
            {t("euroCharge")}: {euro(0, state.language)}
          </Txt>
        </Row>
        <Txt>
          {t("pointsNeeded")}: {inCart ? 0 : Math.max(0, 500 - available)}
        </Txt>
        <Button
          gold
          label={t(inCart ? "rewardInCart" : "addPackage")}
          disabled={inCart || available < 500 || animating}
          onPress={redeemPackage}
        />
      </Card>
      <Card>
        <Txt title>{t("voucher")}</Txt>
        <Txt>250 {t("points")}</Txt>
        <Txt>
          {t("pointsNeeded")}: {Math.max(0, 250 - available)}
        </Txt>
        <Button
          secondary
          label={t(state.coupon ? "couponActive" : "redeem")}
          disabled={available < 250 || state.coupon || animating}
          onPress={() =>
            update((s) => {
              if (s.points - reservedPoints(s.cart) < 250 || s.coupon) return s;
              notify(t("redeemed"));
              return { ...s, points: s.points - 250, coupon: true };
            })
          }
        />
      </Card>
    </View>
  );
}
