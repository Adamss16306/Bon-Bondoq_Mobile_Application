import React, { useEffect, useRef } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { Txt } from "./ui";
import MapView, { Marker } from "react-native-maps";
import { locations } from "../data/locations";
import { useStore } from "../state/store";
export interface MapProps {
  selected: string;
  onSelect: (id: string) => void;
  onFailure: () => void;
}
export default function MapCanvas({ selected, onSelect }: MapProps) {
  const map = useRef<MapView>(null);
  const markers = useRef<
    Record<string, React.ComponentRef<typeof Marker> | null>
  >({});
  const { reducedMotion, t } = useStore();
  useEffect(() => {
    const p = locations.find((x) => x.id === selected)!;
    map.current?.animateToRegion(
      { ...p, latitudeDelta: 0.012, longitudeDelta: 0.018 },
      reducedMotion ? 0 : 350,
    );
    markers.current[selected]?.showCallout();
  }, [selected, reducedMotion]);
  if (
    Platform.OS === "android" &&
    Constants.executionEnvironment !== "storeClient" &&
    !Constants.expoConfig?.extra?.googleMapsConfigured
  )
    return <Txt tone="muted">{t("mapNeedsKey")}</Txt>;
  return (
    <MapView
      ref={map}
      style={{ height: 300, width: "100%" }}
      initialRegion={{
        latitude: 52.514,
        longitude: 13.375,
        latitudeDelta: 0.05,
        longitudeDelta: 0.13,
      }}
      showsUserLocation={false}
      showsMyLocationButton={false}
      scrollEnabled
      zoomEnabled
      accessibilityLabel={t("map")}
    >
      {locations.map((p) => (
        <Marker
          key={p.id}
          ref={(marker) => {
            markers.current[p.id] = marker;
          }}
          coordinate={{ latitude: p.latitude, longitude: p.longitude }}
          title={p.name}
          description={`${t(p.kind === "pickup" ? "demoPickup" : "demoDropoff")} · ${p.label}`}
          pinColor="#17143F"
          onPress={() => onSelect(p.id)}
        />
      ))}
    </MapView>
  );
}
