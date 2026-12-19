import React from "react";
import { View } from "react-native";
import { productById } from "../data/catalog";
import { availability, reorderRecipe } from "../domain";
import { describeOptions } from "../i18n";
import { Product } from "../types";
import { useStore } from "../state/store";
import { ProductCard } from "../components/ProductCard";
import { Button, Card, Row, Txt } from "../components/ui";
import { BranchPicker } from "./CatalogScreen";
export function Collections({
  kind,
  open,
  add,
}: {
  kind: "favorites" | "recipes";
  open: (p: Product) => void;
  add: (p: Product) => void;
}) {
  const { state, update, notify, t } = useStore();
  return (
    <View style={{ gap: 16 }}>
      <BranchPicker />
      {kind === "favorites" ? (
        state.favorites.length ? (
          state.favorites.map((id) => {
            const p = productById(id);
            return p ? (
              <ProductCard key={id} product={p} open={open} add={add} />
            ) : (
              <Card key={id}>
                <Txt tone="error">{t("missingProduct")}</Txt>
              </Card>
            );
          })
        ) : (
          <Card>
            <Txt>{t("favoritesEmpty")}</Txt>
          </Card>
        )
      ) : state.recipes.length ? (
        state.recipes.map((recipe) => {
          const p = productById(recipe.productId),
            issue = availability(
              recipe.productId,
              state.branchId,
              recipe.options,
            );
          return (
            <Card key={recipe.id}>
              <Txt title>{recipe.name}</Txt>
              <Txt>{p?.name[state.language] ?? t("missingProduct")}</Txt>
              <Txt tone="muted">
                {describeOptions(recipe.options, state.language)}
              </Txt>
              {issue && <Txt tone="error">{t(issue)}</Txt>}
              <Row>
                <Button
                  label={t("reorder")}
                  onPress={() =>
                    update((s) => {
                      const result = reorderRecipe(s, recipe);
                      if (result.issue) {
                        notify(t(result.issue));
                        return s;
                      }
                      notify(`${t("added")}: ${recipe.name}`);
                      return { ...s, cart: result.cart };
                    })
                  }
                />
                <Button
                  secondary
                  label={t("remove")}
                  onPress={() => {
                    update((s) => ({
                      ...s,
                      recipes: s.recipes.filter((r) => r.id !== recipe.id),
                    }));
                    notify(t("removed"));
                  }}
                />
              </Row>
            </Card>
          );
        })
      ) : (
        <Card>
          <Txt>{t("recipesEmpty")}</Txt>
        </Card>
      )}
    </View>
  );
}
export { RewardsScreen } from "./RewardsScreen";
