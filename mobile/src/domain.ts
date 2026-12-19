import {
  fulfilmentFees,
  AppState,
  BranchId,
  CartItem,
  Checkout,
  Options,
  Order,
  Recipe,
} from "./types";
import { SafeCard, safeCardLabel } from "./payments/card";
import { earnedPoints } from "./loyalty";
import {
  branches,
  branchRules,
  productById,
  products,
  rewardPackage,
} from "./data/catalog";
import { describeOptions, translate } from "./i18n";
import { demoCardLabel, nextReference } from "./orders";
import { demoOffer, offerEligible, offerSavings } from "./data/offer";
export type Issue =
  | "missingProduct"
  | "unavailable"
  | "weightUnavailable"
  | "fineUnavailable"
  | "grindUnavailable"
  | "cardamomUnavailable"
  | "reviewNeeded"
  | "emptyCart"
  | "chooseDropoff"
  | "choosePayment"
  | "mitteOnly"
  | "rewardOnly"
  | "rewardInCart"
  | "notEnough";
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .toLowerCase()
    .trim();
export function searchProducts(
  query: string,
  category: number,
  branchId: BranchId,
) {
  const q = normalize(query);
  return products.filter(
    (p) =>
      !p.unavailableAt?.includes(branchId) &&
      (!category || p.category === category) &&
      Object.values(p.name).some((name) => normalize(name).includes(q)),
  );
}
export function availability(
  productId: string,
  branchId: BranchId,
  options: Options | null,
): Issue | null {
  const p = productById(productId);
  if (!p) return "missingProduct";
  if (p.unavailableAt?.includes(branchId)) return "unavailable";
  if (!p.customizable) return options ? "grindUnavailable" : null;
  if (!options || !["250", "500", "1000"].includes(options.weight))
    return "weightUnavailable";
  if (!branchRules[branchId].grinds.includes(options.grind))
    return options.grind === "fine" ? "fineUnavailable" : "grindUnavailable";
  if (!branchRules[branchId].cardamom.includes(options.cardamom))
    return "cardamomUnavailable";
  return null;
}
export function unitPrice(
  productId: string,
  branchId: BranchId,
  options: Options | null,
): number {
  const p = productById(productId);
  if (!p) return 0;
  if (!p.customizable) return p.cents;
  const units = Number(options?.weight ?? "250") / 250;
  const extra =
    options?.cardamom === "extra"
      ? 100
      : options?.cardamom === "light"
        ? 50
        : 0;
  return (p.cents + branchRules[branchId].priceExtra + extra) * units;
}
export const lineKey = (
  line: Pick<CartItem, "productId" | "branchId" | "options">,
) =>
  JSON.stringify([
    line.productId,
    line.branchId,
    line.options?.weight ?? "",
    line.options?.grind ?? "",
    line.options?.cardamom ?? "",
  ]);
export function addToCart(
  cart: CartItem[],
  productId: string,
  branchId: BranchId,
  options: Options | null,
  recipeName?: string,
): { cart: CartItem[]; issue?: Issue } {
  if (productById(productId)?.rewardPoints)
    return { cart, issue: "rewardOnly" };
  const issue = availability(productId, branchId, options);
  if (issue) return { cart, issue };
  const item: CartItem = {
    productId,
    branchId,
    options: options ? { ...options } : null,
    quantity: 1,
    ...(recipeName ? { recipeName } : {}),
    review: false,
    quotedCents: unitPrice(productId, branchId, options),
  };
  const key = lineKey(item),
    existing = cart.find((x) => lineKey(x) === key);
  return {
    cart: existing
      ? cart.map((x) =>
          lineKey(x) === key ? { ...x, quantity: x.quantity + 1 } : x,
        )
      : [...cart, item],
  };
}
export const reservedPoints = (cart: CartItem[]) =>
  cart.reduce((sum, x) => sum + (x.rewardPoints ?? 0) * x.quantity, 0);
export function addReward(state: AppState): { state: AppState; issue?: Issue } {
  if (state.cart.some((x) => x.productId === rewardPackage.id))
    return { state, issue: "rewardInCart" };
  if (state.points - reservedPoints(state.cart) < rewardPackage.rewardPoints!)
    return { state, issue: "notEnough" };
  return {
    state: {
      ...state,
      cart: [
        ...state.cart,
        {
          productId: rewardPackage.id,
          branchId: state.branchId,
          options: null,
          quantity: 1,
          quotedCents: rewardPackage.cents,
          rewardPoints: rewardPackage.rewardPoints,
        },
      ],
    },
  };
}
export function reorderRecipe(state: AppState, recipe: Recipe) {
  return addToCart(
    state.cart,
    recipe.productId,
    state.branchId,
    recipe.options,
    recipe.name,
  );
}
export function changeBranch(state: AppState, branchId: BranchId): AppState {
  if (state.branchId === branchId) return state;
  const cart: CartItem[] = [];
  for (const old of state.cart) {
    const line = { ...old, branchId, review: true };
    const existing = cart.find((x) => lineKey(x) === lineKey(line));
    if (existing) existing.quantity += line.quantity;
    else cart.push(line);
  }
  return { ...state, branchId, cart };
}
export function reviewCart(cart: CartItem[]) {
  return cart.map((x) => ({
    ...x,
    quotedCents: unitPrice(x.productId, x.branchId, x.options),
    review: !!availability(x.productId, x.branchId, x.options),
  }));
}
export function totals(
  cart: CartItem[],
  mode: Checkout["mode"],
  coupon = false,
  promotion: boolean | import("./types").SharedOffer = false,
) {
  const subtotal = cart.reduce(
    (sum, x) =>
      sum + unitPrice(x.productId, x.branchId, x.options) * x.quantity,
    0,
  );
  const fee = cart.length ? fulfilmentFees[mode] : 0;
  const offerDiscount = offerSavings(cart, promotion);
  const discount =
    offerDiscount +
    (coupon ? Math.min(500, subtotal + fee - offerDiscount) : 0);
  return {
    subtotal,
    fee,
    discount,
    offerDiscount,
    total: subtotal + fee - discount,
  };
}
export function checkoutIssues(state: AppState, checkout: Checkout): Issue[] {
  const issues: Issue[] = [];
  if (!state.cart.length) issues.push("emptyCart");
  for (const line of state.cart) {
    const rewardCost = productById(line.productId)?.rewardPoints;
    if (rewardCost !== line.rewardPoints || (rewardCost && line.quantity !== 1))
      issues.push("reviewNeeded");
    const issue = availability(line.productId, state.branchId, line.options);
    if (issue) issues.push(issue);
    if (
      line.review ||
      line.branchId !== state.branchId ||
      line.quotedCents !==
        unitPrice(line.productId, state.branchId, line.options)
    )
      issues.push("reviewNeeded");
  }
  if (reservedPoints(state.cart) > state.points) issues.push("notEnough");
  if (checkout.mode !== "pickup") {
    if (checkout.mode === "drone" && state.branchId !== "mitte")
      issues.push("mitteOnly");
    if (
      !["Alexanderplatz · 10178", "Hackescher Markt · 10178"].includes(
        checkout.dropoff,
      )
    )
      issues.push("chooseDropoff");
    if (!["card", "paypal"].includes(checkout.payment))
      issues.push("choosePayment");
  }
  return [...new Set(issues)];
}
// Pure atomic transaction: cart clear, order snapshot and points are one persisted state.
export function confirmOrder(
  state: AppState,
  checkout: Checkout,
  id: string,
  now = new Date().toISOString(),
  card?: SafeCard,
): { state: AppState; order?: Order; issues: Issue[] } {
  if (state.orders.some((x) => x.id === id)) return { state, issues: [] };
  const issues = checkoutIssues(state, checkout);
  if (issues.length) return { state, issues };
  const amounts = totals(
    state.cart,
    checkout.mode,
    state.coupon,
    offerEligible(state),
  );
  const order: Order = {
    id,
    reference: nextReference(state.orders),
    status: "ordered",
    branchLabel: branches.find((b) => b.id === state.branchId)!.name,
    paymentLabel:
      checkout.mode !== "pickup" && checkout.payment === "card"
        ? card
          ? {
              ar: safeCardLabel(card),
              de: safeCardLabel(card),
              en: safeCardLabel(card),
            }
          : { ...demoCardLabel }
        : {
            ar: translate(
              "ar",
              checkout.mode === "pickup" ? "storePayment" : "paypal",
            ),
            de: translate(
              "de",
              checkout.mode === "pickup" ? "storePayment" : "paypal",
            ),
            en: translate(
              "en",
              checkout.mode === "pickup" ? "storePayment" : "paypal",
            ),
          },
    createdAt: now,
    branchId: state.branchId,
    items: state.cart.map((x) => ({
      ...x,
      name: { ...productById(x.productId)!.name },
      options: x.options ? { ...x.options } : null,
      optionLabels: {
        ar: describeOptions(x.options, "ar"),
        de: describeOptions(x.options, "de"),
        en: describeOptions(x.options, "en"),
      },
      unitCents: unitPrice(x.productId, state.branchId, x.options),
    })),
    ...amounts,
    mode: checkout.mode,
    payment: checkout.mode === "pickup" ? "store" : checkout.payment,
    dropoff: checkout.mode === "pickup" ? "" : checkout.dropoff,
    points: earnedPoints(amounts.total),
    redeemedPoints: reservedPoints(state.cart),
    voucherPoints: state.coupon ? 250 : 0,
    ...(amounts.offerDiscount && state.activeOffer
      ? { offerId: state.activeOffer.id }
      : {}),
    offerTitle: amounts.offerDiscount
      ? { ...(state.activeOffer ?? demoOffer).title }
      : null,
  };
  return {
    state: {
      ...state,
      cart: [],
      orders: [...state.orders, order],
      points: state.points + order.points - order.redeemedPoints,
      coupon: false,
      promotions: {
        ...state.promotions,
        used: state.promotions.used || amounts.offerDiscount > 0,
      },
    },
    order,
    issues: [],
  };
}
