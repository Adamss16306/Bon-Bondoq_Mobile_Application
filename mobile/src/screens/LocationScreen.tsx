import React from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { branches } from "../data/catalog";
import { changeBranch } from "../domain";
import { useStore } from "../state/store";
import { Button, Card, Txt } from "../components/ui";
export function LocationScreen() {
  const { offerId } = useLocalSearchParams<{ offerId: string }>();
  const { state, update, t, notify } = useStore();
  return (
    <View style={{ gap: 18, padding: 20 }}>
      <Txt title>{t("chooseLocation")}</Txt>
      <Txt>{t("locationInfo")}</Txt>
      {branches.map((b) => (
        <Card key={b.id}>
          <Txt title>{b.name}</Txt>
          <Button
            label={b.name}
            onPress={() => {
              update((s) => ({
                ...changeBranch(s, b.id),
                locationChosen: true,
              }));
              if (state.cart.length) notify(t("reviewNeeded"));
              router.replace(
                offerId
                  ? { pathname: "/offers", params: { offerId } }
                  : state.cart.length
                    ? "/cart"
                    : "/catalog",
              );
            }}
          />
        </Card>
      ))}
    </View>
  );
}
