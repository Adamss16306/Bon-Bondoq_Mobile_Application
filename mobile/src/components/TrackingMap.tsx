import React, { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import Constants from "expo-constants";
import MapView, { Marker, Polyline } from "react-native-maps";
import { SvgXml } from "react-native-svg";
import {
  routePoints,
  deliveryProgress,
  heading,
  interpolateRoute,
} from "../delivery";
import { Order } from "../types";
import { useStore } from "../state/store";
import {
  storePin,
  homePin,
  courierIcon,
  flightIcon,
  trail,
  ahead,
} from "./routeArt";
import { Button, Txt } from "./ui";
export default function TrackingMap({ order }: { order: Order }) {
  const { branch, destination } = routePoints(order),
    { t, active, reducedMotion } = useStore();
  const map = useRef<MapView>(null),
    follow = useRef(true),
    lastPan = useRef(0);
  const [now, setNow] = useState(() => Date.now());
  const p = deliveryProgress(order, now);
  const pos = destination
    ? interpolateRoute(branch, destination, p.distance)
    : branch;
  const courier = order.mode === "standard";
  const moving = !!destination && active && p.active;
  useEffect(() => {
    if (!moving) return;
    const id = setInterval(() => setNow(Date.now()), reducedMotion ? 1000 : 50);
    return () => clearInterval(id);
  }, [moving, reducedMotion]);
  useEffect(() => {
    if (
      !reducedMotion &&
      follow.current &&
      p.distance > 0 &&
      now - lastPan.current > 1000
    ) {
      map.current?.animateCamera({ center: pos }, { duration: 900 });
      lastPan.current = now;
    }
  }, [now, p.distance, pos, reducedMotion]);
  if (!branch) return <Txt>{t("mapFailed")}</Txt>;
  if (
    Platform.OS === "android" &&
    Constants.executionEnvironment !== "storeClient" &&
    !Constants.expoConfig?.extra?.googleMapsConfigured
  )
    return <Txt tone="muted">{t("mapNeedsKey")}</Txt>;
  const center = () => {
    follow.current = true;
    if (destination)
      map.current?.fitToCoordinates([branch, destination], {
        edgePadding: { top: 95, left: 45, bottom: 42, right: 45 },
        animated: false,
      });
    else
      map.current?.animateToRegion(
        { ...branch, latitudeDelta: 0.008, longitudeDelta: 0.012 },
        0,
      );
  };
  return (
    <View testID="tracking-map" style={{ gap: 6 }}>
      <View style={{ borderRadius: 17, overflow: "hidden" }}>
        <MapView
          style={{ height: 284 }}
          ref={map}
          initialRegion={{
            ...branch,
            latitudeDelta: 0.008,
            longitudeDelta: 0.012,
          }}
          onMapReady={center}
          onTouchStart={() => {
            follow.current = false;
          }}
          onPanDrag={() => {
            follow.current = false;
          }}
          rotateEnabled={false}
          pitchEnabled={false}
        >
          <Marker coordinate={branch} title={branch.name}>
            <View>
              <SvgXml xml={storePin} />
              {destination && (
                <View
                  style={{
                    height: 25,
                    width: 2,
                    alignSelf: "center",
                    backgroundColor: "#17163180",
                  }}
                />
              )}
            </View>
          </Marker>
          {destination && (
            <Marker coordinate={destination} title={destination.label}>
              <View>
                <SvgXml xml={homePin} />
                <View
                  style={{
                    height: 25,
                    width: 2,
                    alignSelf: "center",
                    backgroundColor: "#17163180",
                  }}
                />
              </View>
            </Marker>
          )}
          {destination && (
            <Polyline
              coordinates={[pos, destination]}
              strokeColor={ahead}
              lineDashPattern={[6, 8]}
              strokeWidth={4}
            />
          )}
          {destination && (
            <Polyline
              coordinates={[branch, pos]}
              strokeColor={trail}
              strokeWidth={5}
            />
          )}
          {destination && (
            <Marker
              coordinate={pos}
              title={t(courier ? "routeCourier" : "routeDrone")}
              zIndex={10}
              anchor={{ x: 0.5, y: 0.41 }}
              centerOffset={{ x: 0, y: 8 }}
            >
              <View
                style={{
                  width: 74,
                  height: 86,
                  alignItems: "center",
                  paddingTop: 9,
                }}
              >
                <View
                  style={{
                    position: "absolute",
                    width: 34,
                    height: 10,
                    borderRadius: 16,
                    backgroundColor: "#16163444",
                    top: 60,
                  }}
                />
                <View
                  style={{
                    transform: courier
                      ? [
                          {
                            scaleX:
                              destination.longitude < branch.longitude ? -1 : 1,
                          },
                        ]
                      : [
                          {
                            translateY:
                              moving && !reducedMotion
                                ? 2 * Math.sin(now / 390)
                                : 0,
                          },
                          { rotate: heading(branch, destination) + "deg" },
                        ],
                  }}
                >
                  <SvgXml xml={courier ? courierIcon : flightIcon} />
                </View>
              </View>
            </Marker>
          )}
        </MapView>
      </View>
      <Button
        label={t("recenter")}
        secondary
        icon="locate-outline"
        onPress={center}
      />
    </View>
  );
}
