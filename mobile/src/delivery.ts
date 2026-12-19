import type { Order } from "./types";
import { locations } from "./data/locations";

// Seconds from the persisted order creation time. Adjust these for the presentation.
export const trackingSeconds = {
  confirmed: 0,
  preparing: 5,
  packing: 15,
  depart: 25,
  near: 40,
  delivered: 50,
  pickupReady: 25,
};
const s = trackingSeconds;
const deliveryStages = [
  "trackConfirmed",
  "trackPreparing",
  "trackPacking",
  "trackWay",
  "trackNear",
  "trackDelivered",
] as const;
const pickup = [
  "trackConfirmed",
  "trackPreparing",
  "pickupPacking",
  "trackReady",
] as const;
export type Stage = (typeof deliveryStages)[number] | (typeof pickup)[number];
export const stageIcons = {
  trackConfirmed: "receipt-outline",
  trackPreparing: "cafe-outline",
  trackPacking: "cube-outline",
  pickupPacking: "cube-outline",
  trackWay: "navigate-outline",
  trackNear: "location-outline",
  trackDelivered: "checkmark-circle-outline",
  trackReady: "bag-check-outline",
} as const;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
export function deliveryProgress(
  order: Pick<Order, "mode" | "createdAt">,
  now = Date.now(),
) {
  const start = Date.parse(order.createdAt);
  const elapsed = Number.isFinite(start)
    ? Math.max(0, (now - start) / 1000)
    : 0;
  const isDelivery = order.mode !== "pickup";
  const stages = isDelivery ? deliveryStages : pickup;
  const times = isDelivery
    ? [s.confirmed, s.preparing, s.packing, s.depart, s.near, s.delivered]
    : [s.confirmed, s.preparing, s.packing, s.pickupReady];
  const duration = times[times.length - 1];
  const index = Math.max(0, times.filter((x) => elapsed >= x).length - 1);
  const first = clamp((elapsed - s.depart) / (s.near - s.depart)),
    last = clamp((elapsed - s.near) / (s.delivered - s.near));
  const distance = isDelivery
    ? 0.85 * first * first * (3 - 2 * first) +
      0.45 * first * first * (first - 1) +
      0.15 * (1 - (1 - last) ** 2)
    : 0;
  return {
    stages,
    times,
    index,
    stage: stages[index],
    elapsed,
    duration,
    active: elapsed < duration,
    remaining: Math.max(0, Math.ceil(duration - elapsed)),
    fraction: clamp(elapsed / duration),
    distance,
  };
}
export function routePoints(order: Order) {
  const branch = locations.find((l) => l.branchId === order.branchId)!;
  const destination =
    order.mode !== "pickup"
      ? locations.find(
          (l) => l.kind === "delivery" && l.label === order.dropoff,
        )
      : undefined;
  return { branch, destination };
}
export type Coordinate = { latitude: number; longitude: number };
export function interpolateRoute(
  a: Coordinate,
  b: Coordinate,
  distance: number,
) {
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * distance,
    longitude: a.longitude + (b.longitude - a.longitude) * distance,
  };
}
export function heading(a: Coordinate, b: Coordinate) {
  return (
    (Math.atan2(
      (b.longitude - a.longitude) * Math.cos((a.latitude * Math.PI) / 180),
      b.latitude - a.latitude,
    ) *
      180) /
    Math.PI
  );
}
