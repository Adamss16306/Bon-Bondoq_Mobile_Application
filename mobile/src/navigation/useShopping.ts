import { router } from "expo-router";
import { Options, Product } from "../types";
import { addToCart } from "../domain";
import { useStore } from "../state/store";
export function useShopping() {
  const { update, notify, t } = useStore();
  const add = (p: Product, options: Options | null = null, name?: string) => {
    let success = false;
    update((s) => {
      const result = addToCart(s.cart, p.id, s.branchId, options, name);
      if (result.issue) {
        notify(t(result.issue));
        return s;
      }
      success = true;
      notify(`${t("added")}: ${name ?? p.name[s.language]}`);
      return { ...s, cart: result.cart };
    });
    return success;
  };
  const open = (p: Product) =>
    router.push({ pathname: "/product/[id]", params: { id: p.id } });
  const go = (page: string) =>
    router.navigate(page === "home" ? "/" : (`/${page}` as "/catalog"));
  return { add, open, go };
}
