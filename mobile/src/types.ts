export type Language = "ar" | "de" | "en";
export type Localized = Record<Language, string>;
export type ThemeMode = "system" | "light" | "dark";
export interface SharedOffer {
  id: string;
  productId: string;
  percent: number;
  expiresAt: string;
  title: Localized;
  published?: boolean;
  sendState?: string;
}
export type BranchId = "mitte" | "kreuzberg" | "charlottenburg";
export type Options = {
  weight: "250" | "500" | "1000";
  grind: "whole" | "medium" | "fine";
  cardamom: "none" | "light" | "extra";
};
export interface Product {
  id: string;
  name: Localized;
  category: number;
  cents: number;
  image: string;
  customizable?: boolean;
  demo?: boolean;
  placeholderImage?: boolean;
  unavailableAt?: BranchId[];
  rewardPoints?: number;
  description?: Localized;
}
export interface CartItem {
  productId: string;
  branchId: BranchId;
  options: Options | null;
  quantity: number;
  recipeName?: string;
  quotedCents: number;
  review?: boolean;
  rewardPoints?: number;
}
export interface Recipe {
  id: string;
  name: string;
  productId: string;
  options: Options;
}
// Shared checkout fees in euro cents. Stored receipts retain the amount paid.
export const fulfilmentFees = { pickup: 0, standard: 290, drone: 490 } as const;
export type Fulfilment = keyof typeof fulfilmentFees;
export const isFulfilment = (mode: unknown): mode is Fulfilment =>
  typeof mode === "string" &&
  Object.prototype.hasOwnProperty.call(fulfilmentFees, mode);
export type Payment = "card" | "paypal" | "";
export type Dropoff =
  "" | "Alexanderplatz · 10178" | "Hackescher Markt · 10178";
export interface Checkout {
  mode: Fulfilment;
  payment: Payment;
  dropoff: Dropoff;
}
export interface Order {
  offerId?: string;
  id: string;
  reference: string;
  branchLabel: string;
  paymentLabel: Localized;
  status: "ordered";
  createdAt: string;
  branchId: BranchId;
  items: (CartItem & {
    name: Localized;
    unitCents: number;
    optionLabels: Localized;
  })[];
  mode: Fulfilment;
  payment: Payment | "store";
  dropoff: Dropoff;
  subtotal: number;
  fee: number;
  discount: number;
  total: number;
  points: number;
  redeemedPoints: number;
  voucherPoints: number;
  offerDiscount: number;
  offerTitle: Localized | null;
}
export interface AppState {
  accountId?: string;
  locationChosen?: boolean;
  activeOffer?: SharedOffer | null;
  offers?: SharedOffer[];
  version: 2;
  language: Language;
  theme: ThemeMode;
  branchId: BranchId;
  favorites: string[];
  recipes: Recipe[];
  cart: CartItem[];
  orders: Order[];
  points: number;
  coupon: boolean;
  promotions: { optedIn: boolean; demoScheduled: boolean; used: boolean };
}
