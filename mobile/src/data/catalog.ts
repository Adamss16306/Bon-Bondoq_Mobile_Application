import { products as referenceProducts, categories } from "./referenceCatalog";
import { BranchId, Options, Product } from "../types";
export { categories };
export const branches: { id: BranchId; name: string; note: string }[] = [
  { id: "mitte", name: "Mitte", note: "10178 Berlin" },
  { id: "kreuzberg", name: "Kreuzberg", note: "10997 Berlin" },
  { id: "charlottenburg", name: "Charlottenburg", note: "10623 Berlin" },
];
export const defaultOptions: Options = {
  weight: "250",
  grind: "medium",
  cardamom: "none",
};
// Stable product IDs derive from source asset names, never array positions.
export const products: Product[] = referenceProducts.map((p) => ({
  id: p.image
    .split("/")
    .pop()!
    .replace(/\.[^.]+$/, ""),
  name: { ar: p.ar, de: p.de, en: p.en },
  category: p.category,
  cents: Math.round(p.price * 100),
  image: p.image.split("/").pop()!,
  placeholderImage: p.image.endsWith("nuts-5334.gif"),
  unavailableAt:
    p.id === 4 ? ["kreuzberg"] : p.id === 2 ? ["charlottenburg"] : [],
  // Name/category and branded cup are documented by the supplied catalog/photo.
  description: p.image.includes("coffee-white-mocha")
    ? {
        ar: "وايت موكا من تشكيلة القهوة، في كوب بن وبندق المميز.",
        de: "Weißer Mokka aus unserer Kaffeeauswahl, im charakteristischen Bon & Bondoq Becher.",
        en: "White Mocha from our coffee selection, in the signature Bon & Bondoq cup.",
      }
    : undefined,
}));
products.unshift({
  id: "demo-hazelnut-blend",
  name: {
    ar: "خلطة بن وبندق",
    de: "Haselnuss-Kaffeemischung",
    en: "Hazelnut coffee blend",
  },
  category: 4,
  cents: 850,
  image: "blend",
  customizable: true,
  demo: true,
  description: {
    ar: "خلطة على ذوقك: اختر الوزن والطحنة والهيل، واحفظ اختياراتك لتطلبها مجددًا.",
    de: "Deine Mischung: Gewicht, Mahlgrad und Kardamom wählen und für die nächste Bestellung speichern.",
    en: "Your blend: choose the weight, grind and cardamom, then save your choices for your next order.",
  },
});
export const rewardPackage: Product = {
  id: "reward-bon-bondoq-package",
  name: {
    ar: "بكج بن وبندق",
    de: "Bon & Bondoq Paket",
    en: "Bon & Bondoq Package",
  },
  category: 0,
  cents: 0,
  image: "brand",
  rewardPoints: 500,
  demo: true,
};
export const productById = (id: string) =>
  id === rewardPackage.id ? rewardPackage : products.find((p) => p.id === id);
// Demo-only constraints and price differences, editable independently from UI.
export const branchRules = {
  mitte: {
    priceExtra: 0,
    grinds: ["whole", "medium", "fine"],
    cardamom: ["none", "light", "extra"],
  },
  kreuzberg: {
    priceExtra: 50,
    grinds: ["whole", "medium"],
    cardamom: ["none", "light", "extra"],
  },
  charlottenburg: {
    priceExtra: 100,
    grinds: ["whole", "medium", "fine"],
    cardamom: ["none", "light"],
  },
};
