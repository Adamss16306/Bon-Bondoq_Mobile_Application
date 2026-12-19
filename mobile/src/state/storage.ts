import {
  isFulfilment,
  AppState,
  BranchId,
  CartItem,
  Options,
  Order,
  Recipe,
} from "../types";
import { branches, productById } from "../data/catalog";
import { describeOptions, translate } from "../i18n";
import { demoCardLabel, legacyReference } from "../orders";
import { lineKey } from "../domain";
export const STORAGE_KEY = "bon-bondoq:state";
export const initialState: AppState = {
  version: 2,
  language: "de",
  theme: "system",
  branchId: "mitte",
  favorites: [],
  recipes: [],
  cart: [],
  orders: [],
  points: 180,
  coupon: false,
  promotions: { optedIn: false, demoScheduled: false, used: false },
};
const record = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === "object" && !Array.isArray(x);
const branch = (x: unknown): x is BranchId =>
  ["mitte", "kreuzberg", "charlottenburg"].includes(String(x));
const integer = (x: unknown): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const options = (x: unknown): x is Options =>
  record(x) &&
  ["250", "500", "1000"].includes(String(x.weight)) &&
  ["whole", "medium", "fine"].includes(String(x.grind)) &&
  ["none", "light", "extra"].includes(String(x.cardamom));
function cartItem(x: unknown): x is CartItem {
  return (
    record(x) &&
    typeof x.productId === "string" &&
    branch(x.branchId) &&
    (x.options === null || options(x.options)) &&
    integer(x.quantity) &&
    x.quantity > 0 &&
    integer(x.quotedCents) &&
    (x.recipeName === undefined || typeof x.recipeName === "string") &&
    (x.rewardPoints === undefined || integer(x.rewardPoints))
  );
}
function order(x: unknown): x is Order {
  return (
    record(x) &&
    typeof x.id === "string" &&
    typeof x.createdAt === "string" &&
    branch(x.branchId) &&
    isFulfilment(x.mode) &&
    ["store", "card", "paypal"].includes(String(x.payment)) &&
    ["", "Alexanderplatz · 10178", "Hackescher Markt · 10178"].includes(
      String(x.dropoff),
    ) &&
    ["subtotal", "fee", "discount", "total", "points"].every((k) =>
      integer(x[k]),
    ) &&
    Array.isArray(x.items) &&
    x.items.every(
      (i) =>
        cartItem(i) &&
        record(i) &&
        integer(i.unitCents) &&
        record(i.name) &&
        ["ar", "de", "en"].every(
          (k) => typeof (i.name as Record<string, unknown>)[k] === "string",
        ),
    )
  );
}
// Tolerant v0/missing-field migration. Unknown products/options remain reviewable when structurally valid.
export function hydrateState(raw: string | null): AppState {
  if (!raw) return { ...initialState };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ...initialState };
  }
  if (!record(data)) return { ...initialState };
  if (typeof data.version === "number" && data.version > 2)
    throw new Error("Unsupported storage version");
  const cart: CartItem[] = [];
  if (Array.isArray(data.cart))
    for (const x of data.cart.filter(cartItem)) {
      const clean = { ...x, review: !!x.review || !productById(x.productId) };
      const same = cart.find((i) => lineKey(i) === lineKey(clean));
      if (same) same.quantity += clean.quantity;
      else cart.push(clean);
    }
  const recipes = Array.isArray(data.recipes)
    ? data.recipes.filter(
        (x): x is Recipe =>
          record(x) &&
          typeof x.id === "string" &&
          typeof x.name === "string" &&
          typeof x.productId === "string" &&
          options(x.options),
      )
    : [];
  return {
    ...initialState,
    version: 2,
    ...(typeof data.accountId === "string"
      ? { accountId: data.accountId }
      : {}),
    ...(typeof data.locationChosen === "boolean"
      ? { locationChosen: data.locationChosen }
      : {}),
    language: ["ar", "de", "en"].includes(String(data.language))
      ? (data.language as AppState["language"])
      : initialState.language,
    theme: ["system", "light", "dark"].includes(String(data.theme))
      ? (data.theme as AppState["theme"])
      : "system",
    branchId: branch(data.branchId) ? data.branchId : "mitte",
    favorites: Array.isArray(data.favorites)
      ? [
          ...new Set(
            data.favorites.filter((x): x is string => typeof x === "string"),
          ),
        ]
      : [],
    recipes,
    cart,
    orders: Array.isArray(data.orders)
      ? data.orders.filter(order).map(migrateOrder)
      : [],
    points: integer(data.points) ? data.points : 180,
    coupon: data.coupon === true,
    promotions: record(data.promotions)
      ? {
          optedIn: data.promotions.optedIn === true,
          demoScheduled: data.promotions.demoScheduled === true,
          used: data.promotions.used === true,
        }
      : { ...initialState.promotions },
  };
}

function localized(
  value: unknown,
): value is Record<"ar" | "de" | "en", string> {
  return (
    record(value) &&
    ["ar", "de", "en"].every((k) => typeof value[k] === "string")
  );
}
function migrateOrder(o: Order): Order {
  return {
    ...o,
    offerDiscount: integer(o.offerDiscount) ? o.offerDiscount : 0,
    offerTitle: localized(o.offerTitle) ? o.offerTitle : null,
    redeemedPoints: integer(o.redeemedPoints) ? o.redeemedPoints : 0,
    voucherPoints: integer(o.voucherPoints) ? o.voucherPoints : 0,
    reference:
      typeof o.reference === "string" && o.reference
        ? o.reference
        : legacyReference(o.id),
    status: "ordered",
    branchLabel:
      typeof o.branchLabel === "string"
        ? o.branchLabel
        : branches.find((b) => b.id === o.branchId)!.name,
    paymentLabel: localized(o.paymentLabel)
      ? o.paymentLabel
      : o.payment === "card"
        ? { ...demoCardLabel }
        : {
            ar: translate(
              "ar",
              o.payment === "store" ? "storePayment" : "paypal",
            ),
            de: translate(
              "de",
              o.payment === "store" ? "storePayment" : "paypal",
            ),
            en: translate(
              "en",
              o.payment === "store" ? "storePayment" : "paypal",
            ),
          },
    items: o.items.map((i) => ({
      ...i,
      optionLabels: localized(i.optionLabels)
        ? i.optionLabels
        : {
            ar: describeOptions(i.options, "ar"),
            de: describeOptions(i.options, "de"),
            en: describeOptions(i.options, "en"),
          },
    })),
  };
}
