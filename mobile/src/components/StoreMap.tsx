import React, { useContext, useState } from "react";
import { View } from "react-native";
import { router, usePathname } from "expo-router";
import { ScrollToTop } from "../navigation/visibility";
import { locations } from "../data/locations";
import { changeBranch } from "../domain";
import { useStore } from "../state/store";
import { Button, Card, Txt } from "./ui";
import MapCanvas from "./MapCanvas";
export function StoreMap() {
  const { state, update, t, notify } = useStore();
  const scrollToTop = useContext(ScrollToTop),
    path = usePathname();
  const [selected, setSelected] = useState<string>(state.branchId),
    [failed, setFailed] = useState(false);
  const point = locations.find((x) => x.id === selected)!;
  return (
    <Card>
      <Txt title>{t("stores")}</Txt>
      <Txt tone="muted">{t("mapLegend")}</Txt>
      <MapCanvas
        selected={selected}
        onSelect={setSelected}
        onFailure={() => setFailed(true)}
      />
      {failed && <Txt tone="error">{t("mapFailed")}</Txt>}
      <Card testID="selected-map-location">
        <Txt title>{point.name}</Txt>
        <Txt>{point.label}</Txt>
        <Txt>{t(point.kind === "pickup" ? "demoPickup" : "demoDropoff")}</Txt>
        <Button
          label={t(point.kind === "pickup" ? "shopHere" : "deliveryDetails")}
          onPress={() => {
            if (point.branchId) {
              update((s) => changeBranch(s, point.branchId!));
              notify(`${t("storeChanged")}: ${point.name}`);
            }
            router.navigate(point.kind === "pickup" ? "/catalog" : "/cart");
          }}
        />
      </Card>
      <View style={{ gap: 8 }}>
        {locations.map((p) => (
          <Button
            key={p.id}
            secondary
            selected={selected === p.id}
            label={`${p.name} · ${t(p.kind === "pickup" ? "demoPickup" : "demoDropoff")}`}
            onPress={() => {
              setSelected(p.id);
              if (path === "/stores") scrollToTop();
            }}
          />
        ))}
      </View>
    </Card>
  );
}
