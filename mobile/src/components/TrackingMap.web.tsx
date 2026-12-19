import React, { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LatLngTuple } from "leaflet";
import { View } from "react-native";
import { Order } from "../types";
import {
  routePoints,
  deliveryProgress,
  heading,
  interpolateRoute,
  Coordinate,
} from "../delivery";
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
import "./leaflet.css";
const latLng = (p: Coordinate): LatLngTuple => [p.latitude, p.longitude];
export default function TrackingMap({ order }: { order: Order }) {
  const { t, reducedMotion, active } = useStore();
  const host = useRef<HTMLDivElement>(null),
    center = useRef(() => {}),
    [failed, setFailed] = useState(false);
  const { branch, destination } = routePoints(order),
    vehicleLabel = t(order.mode === "standard" ? "routeCourier" : "routeDrone");
  const { mode, createdAt } = order;
  useEffect(() => {
    if (!branch || !active) return;
    let closed = false,
      map: LeafletMap | undefined,
      timer: ReturnType<typeof setTimeout> | undefined,
      resize: ResizeObserver | undefined;
    void import("leaflet")
      .then((L) => {
        if (closed || !host.current) return;
        const m = (map = L.map(host.current, {
          scrollWheelZoom: true,
          zoomAnimation: !reducedMotion,
          fadeAnimation: !reducedMotion,
        }));
        let follow = true,
          lastPan = 0;
        const stop = () => {
          follow = false;
        };
        m.on("dragstart zoomstart", stop);
        const a = latLng(branch),
          b = destination ? latLng(destination) : undefined;
        const fit = (center.current = () => {
          if (b)
            m.fitBounds([a, b], {
              paddingTopLeft: [55, 85],
              paddingBottomRight: [50, 40],
              maxZoom: 16,
              animate: false,
            });
          else m.setView(a, 15, { animate: false });
          follow = true;
          lastPan = Date.now();
        });
        fit();
        resize = new ResizeObserver(() => {
          m.invalidateSize({ pan: false });
          if (follow) fit();
        });
        resize.observe(host.current);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19,
        })
          .on("tileerror", () => {
            if (!closed) setFailed(true);
          })
          .addTo(m);
        const pin = (at: LatLngTuple, html: string, title: string) =>
          L.marker(at, {
            title,
            icon: L.divIcon({
              className: "bb-pin",
              html: b
                ? html +
                  '<div style="height:27px;width:2px;background:#17163180;margin:-4px auto 0"></div>'
                : html,
              iconSize: [38, b ? 72 : 46],
              iconAnchor: [19, b ? 70 : 44],
            }),
          }).addTo(m);
        pin(a, storePin, branch.name);
        if (!destination || !b) return;
        pin(b, homePin, destination.label);
        const rest = L.polyline([a, b], {
          color: ahead,
          dashArray: "6 8",
          weight: 4,
        }).addTo(m);
        const path = L.polyline([a, a], { color: trail, weight: 5 }).addTo(m);
        const courier = mode === "standard";
        const vehicle = L.marker(a, {
          icon: L.divIcon({
            className: courier ? "bb-courier" : "bb-drone",
            html:
              '<div style="filter:drop-shadow(0 4px 4px #17163166)">' +
              (courier ? courierIcon : flightIcon) +
              "</div>",
            iconSize: [52, 52],
            iconAnchor: [26, 26],
          }),
          title: vehicleLabel,
          zIndexOffset: 1000,
          interactive: false,
        }).addTo(m);
        const el = vehicle.getElement()!,
          inner = el.firstElementChild as HTMLElement;
        const angle = heading(branch, destination);
        function frame() {
          const now = Date.now(),
            p = deliveryProgress({ mode, createdAt }, now);
          const pos = latLng(
            interpolateRoute(branch, destination!, p.distance),
          );
          vehicle.setLatLng(pos);
          el.dataset.distance = String(p.distance);
          inner.style.transform = courier
            ? angle < 0
              ? "scaleX(-1)"
              : "none"
            : "translateY(" +
              (reducedMotion || !p.active ? 0 : 2.5 * Math.sin(now / 390)) +
              "px) rotate(" +
              angle +
              "deg)";
          rest.setLatLngs([pos, b!]);
          path.setLatLngs([a, pos]);
          if (
            follow &&
            !reducedMotion &&
            p.distance > 0 &&
            now - lastPan > 1000
          ) {
            m.panTo(pos, { animate: true, duration: 0.9 });
            lastPan = now;
          }
          if (p.active) timer = setTimeout(frame, reducedMotion ? 1000 : 40);
        }
        frame();
      })
      .catch(() => {
        if (!closed) setFailed(true);
      });
    return () => {
      closed = true;
      clearTimeout(timer);
      resize?.disconnect();
      map?.remove();
      center.current = () => {};
    };
  }, [
    branch,
    destination,
    mode,
    createdAt,
    reducedMotion,
    active,
    vehicleLabel,
  ]);
  if (!branch) return <Txt>{t("mapFailed")}</Txt>;
  return (
    <View style={{ gap: 6 }} testID="tracking-map">
      <div
        ref={host}
        aria-label={t("map")}
        style={{
          height: 284,
          borderRadius: 17,
          overflow: "hidden",
          backgroundColor: "#e6e8e2",
          isolation: "isolate",
        }}
      />
      {failed && <Txt tone="muted">{t("mapFailed")}</Txt>}
      <Button
        label={t("recenter")}
        icon="locate-outline"
        secondary
        onPress={() => center.current()}
      />
    </View>
  );
}
