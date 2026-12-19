import { AppState, CartItem, Language, Localized, SharedOffer } from "../types";
import { productById } from "./catalog";
export const demoOffer = {
  id: "bb-white-mocha-10-v1",
  notificationId: "bb-demo-offer-v1",
  productId: "coffee-white-mocha",
  percent: 10,
  delaySeconds: 20,
  title: {
    ar: "عرض من بن وبندق",
    de: "Angebot von Bon & Bondoq",
    en: "Bon & Bondoq offer",
  } as Localized,
};
export function offerText(
  language: Language,
  offer = demoOffer as Pick<SharedOffer, "productId" | "percent">,
) {
  const name = productById(offer.productId)!.name[language],
    percent = offer.percent;
  return {
    ar: `خصم ${percent}٪ على ${name} في طلبك القادم. رسوم التوصيل غير مشمولة. عرض لمرة واحدة.`,
    de: `${percent} % Rabatt auf ${name} bei deiner nächsten Bestellung. Liefergebühr ausgenommen. Einmaliges Angebot.`,
    en: `${percent}% off ${name} in your next order. Delivery fee excluded. One-time offer.`,
  }[language];
}
export const offerEligible = (state: AppState): boolean | SharedOffer =>
  state.accountId
    ? state.activeOffer &&
      state.activeOffer.published &&
      Date.parse(state.activeOffer.expiresAt) > Date.now() &&
      !state.orders.some((o) => o.offerId === state.activeOffer!.id)
      ? state.activeOffer
      : false
    : state.promotions.optedIn && !state.promotions.used;
export function offerSavings(
  cart: CartItem[],
  eligible: boolean | SharedOffer,
) {
  if (!eligible) return 0;
  const offer = typeof eligible === "object" ? eligible : demoOffer;
  const base = cart
    .filter((x) => x.productId === offer.productId && !x.rewardPoints)
    .reduce((sum, x) => sum + x.quotedCents * x.quantity, 0);
  return Math.round((base * offer.percent) / 100);
}

export function offerPrice(state: AppState, productId: string, cents: number) {
  const offer = offerEligible(state);
  return offer && typeof offer === "object" && offer.productId === productId
    ? cents - Math.round((cents * offer.percent) / 100)
    : cents;
}
