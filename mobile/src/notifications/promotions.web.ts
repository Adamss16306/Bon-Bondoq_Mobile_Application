import { Language } from "../types";
export const supported = false;
export async function requestOfferPermission() {
  return false;
}
export async function scheduleOffer(_language: Language) {
  throw new Error("Native notification build required");
}
export async function cancelOffers() {}
export function subscribeOfferTap(_open: (offerId: string) => void) {
  return () => {};
}

export const registeredDevice = () => "";
export async function registerIfPermitted() {}
export async function registerDevice() {
  throw new Error("notificationNative");
}
