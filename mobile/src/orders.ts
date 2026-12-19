import { Localized, Order } from "./types";
export const demoCardLabel: Localized = {
  ar: "بطاقة •••• 4242",
  de: "Karte •••• 4242",
  en: "Card •••• 4242",
};
// Deterministic migration: the original technical identifier is never replaced.
export function legacyReference(id: string) {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return `BB-L${(hash >>> 0).toString(36).toUpperCase().padStart(7, "0")}`;
}
export function nextReference(orders: Order[]) {
  let number = orders.length + 1;
  while (
    orders.some((o) => o.reference === `BB-${String(number).padStart(6, "0")}`)
  )
    number++;
  return `BB-${String(number).padStart(6, "0")}`;
}
