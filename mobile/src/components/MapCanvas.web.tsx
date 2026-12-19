import React, { useEffect, useRef } from "react";
import type { Map, Marker } from "leaflet";
import { Ionicons } from "@expo/vector-icons";
import "./leaflet.css";
import { locations } from "../data/locations";
import { useStore } from "../state/store";
interface MapProps {
  selected: string;
  onSelect: (id: string) => void;
  onFailure: () => void;
}
export default function MapCanvas({ selected, onSelect, onFailure }: MapProps) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<Map | null>(null),
    markers = useRef<Record<string, Marker>>({});
  const callbacks = useRef({ onSelect, onFailure });
  const zooming = useRef(false),
    pendingFocus = useRef<string | null>(null);
  const focusLocation = useRef<(id: string) => void>(() => {});
  useEffect(() => {
    callbacks.current = { onSelect, onFailure };
  }, [onSelect, onFailure]);
  const { t } = useStore();
  useEffect(() => {
    let disposed = false;
    void import("leaflet")
      .then((L) => {
        if (disposed || !container.current) return;
        const instance = L.map(container.current, {
          scrollWheelZoom: true,
        }).setView([52.514, 13.375], 11);
        map.current = instance;
        focusLocation.current = (id) => {
          const point = locations.find((x) => x.id === id)!;
          instance.stop();
          instance.setView([point.latitude, point.longitude], 14, {
            animate: false,
          });
        };
        instance.on("zoomstart", () => {
          zooming.current = true;
        });
        instance.on("zoomend", () => {
          zooming.current = false;
          const id = pendingFocus.current;
          pendingFocus.current = null;
          // Leaflet's stop() stops panning, not an active CSS zoom. Apply the
          // latest selection once that transition has committed its camera.
          if (id) focusLocation.current(id);
        });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
          .on("tileerror", () => callbacks.current.onFailure())
          .addTo(instance);
        for (const p of locations) {
          const icon = L.divIcon({
            className: "bb-map-pin",
            html: `<span aria-hidden="true" style="font-family:ionicons;font-size:36px;line-height:40px;color:#17143F;text-shadow:0 1px 3px white">${String.fromCodePoint(Number(Ionicons.glyphMap["location-sharp"]))}</span>`,
            iconSize: [36, 40],
            iconAnchor: [18, 20],
          });
          markers.current[p.id] = L.marker([p.latitude, p.longitude], {
            icon,
            title: p.name,
            alt: p.name,
          })
            .addTo(instance)
            .bindTooltip(p.name)
            .on("click", () => callbacks.current.onSelect(p.id));
        }
      })
      .catch(() => callbacks.current.onFailure());
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
      zooming.current = false;
      pendingFocus.current = null;
      focusLocation.current = () => {};
    };
  }, []);
  useEffect(() => {
    // Keep only the newest request while a user-triggered zoom is finishing.
    if (zooming.current) pendingFocus.current = selected;
    else focusLocation.current(selected);
    Object.entries(markers.current).forEach(([id, marker]) => {
      marker.setZIndexOffset(id === selected ? 1000 : 0);
      if (id !== selected) marker.closeTooltip();
    });
    markers.current[selected]?.openTooltip();
  }, [selected]);
  return (
    <div
      ref={container}
      role="region"
      aria-label={t("map")}
      data-testid="interactive-map"
      style={{
        height: 300,
        width: "100%",
        borderRadius: 16,
        zIndex: 0,
        background: "#e5ecde",
      }}
    />
  );
}
